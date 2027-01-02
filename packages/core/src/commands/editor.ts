// Editor: spouští příkazy, drží Undo / Redo a hlídá zámky (základ 6, katalog kreslení část 4).
// Každý úspěšný příkaz = jeden krok zpět. Model je neměnný, snímek je předchozí model.
import { withNoteMarks } from '../furniture/note-marks.ts';
import { describeViolation, newLockViolations } from '../constraints/locks.ts';
import type { IdGenerator } from '../ids/index.ts';
import { describeOpeningViolation, openingViolations } from '../opening/validate.ts';
import { wallShapeViolation } from '../wall/shape.ts';
import { ModelLru } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import { MAIN_MODEL, type Model, type VariantRef } from '../model/types.ts';
import type { AnyCommand, CommandRegistry } from './registry.ts';
import { followAll } from './follow.ts';
import { validate } from './schema.ts';
import { History, type HistoryMark, type HistoryState } from './history.ts';
import { CommandFailure, fail, type CommandError, type CommandResult } from './types.ts';
import { copyParams } from './params-copy.ts';
import { watched, type EditorWatch } from './watch.ts';
import { coercePoints } from './schema-points.ts';
import { nonFiniteChange, nonFiniteMessage } from '../model/non-finite.ts';
import { sameContent } from '../model/unchanged.ts';

export type QueryResult =
  { readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly error: CommandError };

export type ExecuteResult =
  | {
      readonly ok: true;
      readonly created: readonly string[];
      /** Upozornění navázaných přepočtů: co příkaz cestou smazal (elektro se stěnou…). Jen když nějaké je. */
      readonly notes?: readonly string[];
      /** Pojmenované výstupy příkazu pro AI (CommandResult.output). */
      readonly output?: Readonly<Record<string, unknown>>;
    }
  | { readonly ok: false; readonly error: CommandError };

/** Výsledek příkazu a model, který by po něm platil (u odmítnutí model beze změny). */
export interface Trial {
  readonly result: ExecuteResult;
  readonly model: Model;
}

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
  /** Kdo se dozví o každém běhu (záznam kroků programu). */
  readonly watch?: EditorWatch;
}

const passed = (r: { readonly ok: boolean }) => r.ok;

export class Editor {
  private current: Model;
  private readonly steps: History;
  private readonly listeners = new Set<(m: Model) => void>();
  private readonly previews = new ModelLru<Model | null>(PREVIEW_MEMO_LIMIT);
  /** Id, která se vydají přednostně (přehrání dávky AI se stejnými id jako v náhledu, K6). */
  private idQueue: string[] = [];
  private readonly nextId = () => this.idQueue.shift() ?? this.options.newId();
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

  /** Příkaz posledního kroku Zpět; sloučený krok ho nemá. */
  get lastCommand(): string | undefined {
    return this.steps.lastCommand;
  }

  subscribe(fn: (m: Model) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Spustí příkaz podle jména s parametry v JSON. Při chybě se model nezmění. */
  execute(name: string, input: unknown): ExecuteResult {
    return watched(this.options.watch, 'command', name, () => this.apply(name, input), passed);
  }

  private apply(name: string, input: unknown): ExecuteResult {
    const { result, model } = this.compute(name, input);
    // Beze změny obsahu žádný krok Zpět a Znovu zůstane (fronta 01-19).
    if (result.ok && !sameContent(this.current, model))
      this.commit(this.options.registry.get(name)?.label ?? name, model, name);
    return result;
  }

  /**
   * Příkaz bez kroku Zpět (prohlížení: přepnutí sady, otevření podlaží – 04-4). Změna se promítne i do uložených
   * kroků, takže Zpět vrátí poslední úpravu a sadu nechá. Krok, na který příkaz nejde použít, zůstane.
   */
  executeQuiet(name: string, input: unknown, applies: (m: Model) => boolean = () => true): ExecuteResult {
    return watched(this.options.watch, 'command', name, () => this.applyQuiet(name, input, applies), passed);
  }

  private applyQuiet(name: string, input: unknown, applies: (m: Model) => boolean): ExecuteResult {
    const { result, model } = this.compute(name, input);
    const def = this.options.registry.get(name);
    if (!result.ok || !def || sameContent(this.current, model)) return result;
    this.steps.rewrite((m) => (applies(m) ? this.replay(def, input, result.created, m) : m));
    this.set(model);
    return result;
  }

  /** Tentýž příkaz se stejnými id nad starším modelem; když na něj nejde použít, model beze změny. */
  private replay(def: AnyCommand, input: unknown, ids: readonly string[], m: Model): Model {
    try {
      const params = coercePoints(def.params, copyParams(input));
      return this.withIds(ids, () => def.run(m, params, { newId: this.nextId, variant: this.variant }).model);
    } catch (e) {
      if (e instanceof CommandFailure) return m;
      throw e;
    }
  }

  /**
   * Příkaz nanečisto (AI, dryRun): stejná odpověď jako `execute` a model, jaký by vznikl; model editoru,
   * Zpět ani Znovu se nezmění a posluchači se nic nedozví.
   */
  dryRun(name: string, input: unknown): Trial {
    const t = this.compute(name, input);
    return t.result.ok && !sameContent(this.current, t.model) ? t : { ...t, model: this.current };
  }

  private compute(name: string, input: unknown): Trial {
    const refuse = (error: CommandError): Trial => ({ result: { ok: false, error }, model: this.current });
    const def = this.options.registry.get(name);
    if (!def) return refuse({ code: 'unknown-command', message: `Neznámý příkaz ${name}` });
    const params = coercePoints(def.params, copyParams(input));
    const problems = validate(def.params, params);
    if (problems.length) return refuse({ code: 'invalid-params', message: problems.join('; ') });
    let result: CommandResult;
    let model: Model;
    const notes: string[] = [];
    try {
      result = def.run(this.current, params, { newId: this.nextId, variant: this.variant });
      notes.push(...(result.notes ?? []));
      model = this.follow(result, notes);
    } catch (e) {
      if (e instanceof CommandFailure) return refuse({ code: e.code, message: e.message });
      throw e;
    }
    const violations = newLockViolations(this.current, model);
    const first = violations[0];
    if (first) {
      const dimensionIds = violations.map((v) => v.dimensionId);
      return refuse({ code: 'lock-violation', message: describeViolation(first), dimensionIds });
    }
    const bad = openingViolations(this.current, model)[0];
    if (bad) return refuse({ code: 'invalid', message: describeOpeningViolation(bad) });
    const shape = wallShapeViolation(this.current, model);
    if (shape) return refuse({ code: 'invalid', message: shape });
    const nan = nonFiniteChange(this.current, model);
    if (nan) return refuse({ code: 'invalid', message: nonFiniteMessage(nan) });
    const out = result.output ? { output: result.output } : {};
    const created = result.created ?? [];
    return {
      result: { ok: true, created, ...(notes.length ? { notes: withNoteMarks(model, notes) } : {}), ...out },
      model,
    };
  }

  /**
   * Zkušební běh příkazu: vrátí model po změně, ale nic neuloží (náhled při tažení myší).
   * Chyba nebo porušený zámek = null. Stejný příkaz a parametry nad stejným modelem = tentýž objekt.
   */
  preview(name: string, params: unknown): Model | null {
    const def = this.options.registry.get(name);
    if (!def || validate(def.params, params).length) return null;
    const key = `${name}|${JSON.stringify(this.variant)}|${JSON.stringify(params)}`;
    return this.previews.take(this.current, key, () =>
      watched(this.options.watch, 'preview', name, () => this.tryRun(def, copyParams(params)), Boolean),
    );
  }

  /** Proč příkaz s otvorem neprojde, když náhled vrátil null; neznámý důvod = null. */
  refusal(name: string, params: unknown): string | null {
    const def = this.options.registry.get(name);
    if (!def || validate(def.params, params).length) return null;
    try {
      const run = def.run(this.current, copyParams(params), { newId: this.nextId, variant: this.variant });
      return openingViolations(this.current, run.model)[0]?.message ?? null;
    } catch (e) {
      if (e instanceof CommandFailure) return e.message;
      throw e;
    }
  }

  private tryRun(def: AnyCommand, params: unknown): Model | null {
    countWork('preview');
    try {
      const run = def.run(this.current, params, { newId: this.nextId, variant: this.variant });
      const m = this.follow(run);
      const bad = newLockViolations(this.current, m).length || openingViolations(this.current, m).length;
      if (bad || wallShapeViolation(this.current, m)) return null;
      return nonFiniteChange(this.current, m) === null ? m : null;
    } catch (e) {
      if (e instanceof CommandFailure) return null;
      throw e;
    }
  }

  /** Navázané přepočty po příkazu (commands/follow.ts). */
  private follow({ model: after, unfiled = [] }: CommandResult, notes?: string[]): Model {
    // Nesmyslnou stěnu (oblouk o vzepětí kilometru) odmítnout dřív, než na ní přepočty spadnou (RD-45).
    const shape = wallShapeViolation(this.current, after);
    if (shape) fail('invalid', shape);
    return followAll(this.current, after, { newId: this.nextId, variant: this.variant, unfiled }, notes);
  }

  /**
   * Spustí `fn` tak, že nová id se berou nejdřív ze seznamu `ids`, pak zase z generátoru (přehrání zápisů
   * dávky AI: prvky dostanou stejná id jako v náhledu, takže na ně navazující příkazy sedí).
   */
  withIds<T>(ids: readonly string[], fn: () => T): T {
    this.idQueue = [...ids];
    try {
      return fn();
    } finally {
      this.idQueue = [];
    }
  }

  /** Spustí dotaz (jen čtení, bez Undo) podle jména s parametry v JSON. */
  query(name: string, input: unknown): QueryResult {
    return watched(this.options.watch, 'query', name, () => this.ask(name, input), passed);
  }

  private ask(name: string, input: unknown): QueryResult {
    const def = this.options.registry.getQuery(name);
    if (!def) return { ok: false, error: { code: 'unknown-command', message: `Neznámý dotaz ${name}` } };
    const params = coercePoints(def.params, input);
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

  private commit(label: string, after: Model, command?: string) {
    this.steps.commit(label, this.current, after, command);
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
    return watched(this.options.watch, 'history', 'undo', () => this.step(this.steps.undo(floor)), Boolean);
  }

  redo(floor?: HistoryMark | null): boolean {
    return watched(this.options.watch, 'history', 'redo', () => this.step(this.steps.redo(floor)), Boolean);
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

  /** Tvary vlastních šablon se spočítají znovu (načetla se knihovna odečítání); krok Zpět nevzniká. */
  refreshTemplates() {
    const itemTemplates = Object.fromEntries(
      Object.entries(this.current.itemTemplates).map(([id, t]) => [id, { ...t }]),
    );
    this.set({ ...this.current, itemTemplates });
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
