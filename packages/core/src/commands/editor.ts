// Editor: spouští příkazy, drží Undo / Redo a hlídá zámky (základ 6, katalog kreslení část 4).
// Každý úspěšný příkaz = jeden krok zpět. Model je neměnný, snímek je předchozí model.
import { describeViolation, lockViolations } from '../constraints/locks.ts';
import type { IdGenerator } from '../ids/index.ts';
import { followOpenings } from '../opening/follow.ts';
import { followSlabs } from '../slab/link.ts';
import { followElectro } from '../electro/follow.ts';
import { followElevations } from './section/auto.ts';
import { followRoofFrames } from '../roof-frame/follow.ts';
import { followDormers } from '../dormer/follow.ts';
import { followStairs } from '../stair/follow.ts';
import { followRailings } from '../railing/follow.ts';
import { followBeamCuts, followBeamPlaces } from '../beam/follow.ts';
import { followGroups } from '../group/follow.ts';
import { describeOpeningViolation, openingViolations } from '../opening/validate.ts';
import { wallShapeViolation } from '../wall/shape.ts';
import { ModelLru } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import { MAIN_MODEL, type Model, type VariantRef } from '../model/types.ts';
import type { AnyCommand, CommandRegistry } from './registry.ts';
import { validate } from './schema.ts';
import { History, type HistoryMark, type HistoryState } from './history.ts';
import { CommandFailure, type CommandError, type CommandResult } from './types.ts';

export type QueryResult =
  { readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly error: CommandError };

export type ExecuteResult =
  | { readonly ok: true; readonly created: readonly string[] }
  | { readonly ok: false; readonly error: CommandError };

/** Kolik posledních náhledů (model × příkaz × parametry) si editor drží (revize 51-1). */
export const PREVIEW_MEMO_LIMIT = 8;

/** Uložený stav editoru (model + historie); zvenku neprůhledný. */
export interface EditorState extends HistoryState {
  readonly model: Model;
}

export type { HistoryMark } from './history.ts';

export interface EditorOptions {
  readonly registry: CommandRegistry;
  readonly newId: IdGenerator;
  readonly variant?: VariantRef;
  readonly historyLimit?: number;
}

export class Editor {
  private current: Model;
  private readonly steps: History;
  private readonly listeners = new Set<(m: Model) => void>();
  private readonly previews = new ModelLru<Model | null>(PREVIEW_MEMO_LIMIT);
  variant: VariantRef;

  constructor(
    model: Model,
    private readonly options: EditorOptions,
  ) {
    this.current = model;
    this.steps = new History(options.historyLimit ?? 200);
    this.variant = options.variant ?? MAIN_MODEL;
  }

  get model(): Model {
    return this.current;
  }

  get canUndo(): boolean {
    return this.steps.canUndo();
  }

  get canRedo(): boolean {
    return this.steps.canRedo();
  }

  /** Názvy kroků pro Undo (nejnovější poslední). */
  get history(): string[] {
    return this.steps.labels;
  }

  subscribe(fn: (m: Model) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Spustí příkaz podle jména s parametry v JSON. Při chybě se model nezmění. */
  execute(name: string, params: unknown): ExecuteResult {
    const def = this.options.registry.get(name);
    if (!def) return { ok: false, error: { code: 'unknown-command', message: `Neznámý příkaz ${name}` } };
    const problems = validate(def.params, params);
    if (problems.length)
      return { ok: false, error: { code: 'invalid-params', message: problems.join('; ') } };
    let result: CommandResult;
    try {
      result = def.run(this.current, params, { newId: this.options.newId, variant: this.variant });
    } catch (e) {
      if (e instanceof CommandFailure) return { ok: false, error: { code: e.code, message: e.message } };
      throw e;
    }
    const model = this.follow(result.model);
    const violations = lockViolations(model);
    const first = violations[0];
    if (first) {
      const dimensionIds = violations.map((v) => v.dimensionId);
      return {
        ok: false,
        error: { code: 'lock-violation', message: describeViolation(first), dimensionIds },
      };
    }
    const bad = openingViolations(this.current, model)[0];
    if (bad) return { ok: false, error: { code: 'invalid', message: describeOpeningViolation(bad) } };
    const shape = wallShapeViolation(this.current, model);
    if (shape) return { ok: false, error: { code: 'invalid', message: shape } };
    this.commit(def.label, model);
    return { ok: true, created: result.created ?? [] };
  }

  /**
   * Zkušební běh příkazu: vrátí model po změně, ale nic neuloží (náhled při tažení myší).
   * Chyba nebo porušený zámek = null. Stejný příkaz a parametry nad stejným modelem = tentýž objekt.
   */
  preview(name: string, params: unknown): Model | null {
    const def = this.options.registry.get(name);
    if (!def || validate(def.params, params).length) return null;
    const key = `${name}|${JSON.stringify(this.variant)}|${JSON.stringify(params)}`;
    return this.previews.take(this.current, key, () => this.tryRun(def, params));
  }

  private tryRun(def: AnyCommand, params: unknown): Model | null {
    countWork('preview');
    try {
      const run = def.run(this.current, params, { newId: this.options.newId, variant: this.variant }).model;
      const m = this.follow(run);
      const bad = lockViolations(m).length || openingViolations(this.current, m).length;
      return bad || wallShapeViolation(this.current, m) ? null : m;
    } catch (e) {
      if (e instanceof CommandFailure) return null;
      throw e;
    }
  }

  /** Navázané přepočty po příkazu: vikýře, otvory, desky, elektro, trámy, krov, automatické pohledy, skupiny. */
  private follow(after: Model): Model {
    const b = this.current;
    const id = this.options.newId;
    const m = followRoofFrames(
      b,
      followBeamPlaces(
        b,
        followElectro(
          b,
          followSlabs(
            b,
            followOpenings(b, followRailings(b, followStairs(b, followDormers(b, after, id), id))),
          ),
        ),
      ),
      id,
    );
    // Zakončení trámů ke zmizelým prvkům se ruší až po krovu (ten maže své trámy).
    const cut = followBeamCuts(b, m);
    const grouped = followGroups(b, followElevations(b, cut, id), { newId: id, variant: this.variant });
    // Přenos mezi instancemi skupin maže a kopíruje prvky – zakončení se zkontrolují ještě jednou.
    return grouped === cut ? grouped : followBeamCuts(b, grouped);
  }

  /** Spustí dotaz (jen čtení, bez Undo) podle jména s parametry v JSON. */
  query(name: string, params: unknown): QueryResult {
    const def = this.options.registry.getQuery(name);
    if (!def) return { ok: false, error: { code: 'unknown-command', message: `Neznámý dotaz ${name}` } };
    const problems = validate(def.params, params);
    if (problems.length)
      return { ok: false, error: { code: 'invalid-params', message: problems.join('; ') } };
    try {
      return { ok: true, data: def.run(this.current, params) };
    } catch (e) {
      if (e instanceof CommandFailure) return { ok: false, error: { code: e.code, message: e.message } };
      throw e;
    }
  }

  private commit(label: string, after: Model) {
    this.steps.commit(label, this.current, after);
    this.set(after);
  }

  /** Značka místa v historii: vstup do úprav skupiny, otevření dialogu (revize 01-2, 04-1, 62-1). */
  mark(): HistoryMark {
    return this.steps.mark(this.current);
  }

  canUndoFrom(floor?: HistoryMark | null): boolean {
    return this.steps.canUndo(floor);
  }

  canRedoFrom(floor?: HistoryMark | null): boolean {
    return this.steps.canRedo(floor);
  }

  /** Sloučí kroky od značky do jednoho (režim Upravit skupinu: celá úprava = jeden krok Undo). */
  squash(mark: HistoryMark, label: string): boolean {
    return this.steps.squash(mark, label, this.current);
  }

  /** Zahodí kroky od značky a vrátí model značky (Zrušit v režimu úprav), bez Znovu. */
  rollback(mark: HistoryMark) {
    const model = this.steps.rollback(mark);
    if (model !== this.current) this.set(model);
  }

  /** Krok zpět; s hranicí jen ke značce (kroky z doby před ní zůstanou). */
  undo(floor?: HistoryMark | null): boolean {
    return this.step(this.steps.undo(floor));
  }

  redo(floor?: HistoryMark | null): boolean {
    return this.step(this.steps.redo(floor));
  }

  private step(model: Model | null): boolean {
    if (model) this.set(model);
    return model !== null;
  }

  /** Nahradí celý model (otevření souboru); historie se smaže. */
  load(model: Model) {
    this.steps.clear();
    this.set(model);
  }

  /** Uloží model i historii (cvičný projekt v lekci: po skončení se vrátí původní stav). */
  saveState(): EditorState {
    return { model: this.current, ...this.steps.save() };
  }

  /** Vrátí stav uložený `saveState` (model i Zpět / Znovu). */
  restoreState(state: EditorState) {
    this.steps.restore(state);
    this.set(state.model);
  }

  private set(model: Model) {
    this.current = model;
    for (const fn of this.listeners) fn(model);
  }
}
