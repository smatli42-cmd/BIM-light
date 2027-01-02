// Sezení AI nad jedním projektem (etapa K0): drží editor (model a Zpět), volá nástroje kurátorované sady přes
// registr (základy 6, 15) a odpovídá podle zásad návrhu (část 3): každý zápis vrátí stručný rozdíl a nálezy
// kontroly – co přibylo a co zmizelo; zápis jde pustit nanečisto (dryRun); dávka = jeden krok Zpět.
// Bez souborů a sítě (základy 9, 13) – soubor otevírá a ukládá most k AI (packages/mcp), později okno v aplikaci.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor, type ExecuteResult, type HistoryMark } from '../commands/editor.ts';
import type { CommandRegistry, ToolDescription } from '../commands/registry.ts';
import type { EditorWatch } from '../commands/watch.ts';
import { createGlobalId } from '../ids/global-id.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model, VariantRef } from '../model/types.ts';
import { stepsLabel } from '../stair/calc.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { toToolName } from './api-tools.ts';
import { canonicalName } from './command-search.ts';
import { resultShape, shapeResult } from './command-shape.ts';
import { COMMAND_TOOLS, findCommands, similarNames } from './command-tools.ts';
import { findingsDelta, modelDiff } from './diff.ts';
import { SESSION_TOOLS, STAIR_TOOLSET, withDryRun } from './toolset.ts';
import { WriteLog, type AiWrite } from './write-log.ts';

export interface ToolReply {
  readonly ok: boolean;
  readonly data?: unknown;
  readonly error?: { readonly code: string; readonly message: string };
}

export interface AiSessionOptions {
  readonly registry?: CommandRegistry;
  readonly newId?: IdGenerator;
  readonly toolset?: readonly string[];
  /**
   * Nástroje sezení (ai.batch, history.undo, command.find, command.run); výchozí všechny. Okno AI v aplikaci
   * má dávku samo a pracuje jen se sadou (K6): předá [].
   */
  readonly sessionTools?: readonly string[];
  /** Varianta modelu, ve které se pracuje (jako editor aplikace). */
  readonly variant?: VariantRef;
  /** Pozorovatel vlastního editoru (záznam kroků). */
  readonly watch?: EditorWatch;
  /** Editor, ve kterém se pracuje (most naživo, M1: živý editor aplikace); jinak vlastní nad modelem. */
  readonly editor?: Editor;
  /** Předpona kroků Zpět („AI: “): zápis mimo dávku = vlastní krok „AI: Schodiště“, dávka „AI: název“. */
  readonly stepPrefix?: string;
}

type StairLine = { id: string; error: string } | { id: string; label: string; perFlight: number[] };

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

/** Zápis prošel, ale model zůstal stejný (např. posun stěny podél její osy) – AI to nesmí hlásit jako hotové. */
const UNCHANGED = 'Příkaz proběhl, ale nic nezměnil – ověř současný stav dotazem a zkontroluj parametry.';

const failedText = (name: string, e: unknown) =>
  `${name} se s těmito parametry nepodařilo spočítat a model se nezměnil. Zkontroluj tvar a názvy parametrů ` +
  `(command_find). Technický důvod: ${e instanceof Error ? e.message : String(e)}`;

/** Nástroje sezení: dávka, krok zpět a obecný přístup k registru (command.find / command.run). */
const OWN_TOOLS: readonly ToolDescription[] = [...SESSION_TOOLS, ...COMMAND_TOOLS];

/** Nástroje sady pro AI bez otevřeného projektu (seznam pro klienta MCP i okno AI v aplikaci). */
export function aiTools(
  registry: CommandRegistry = createCoreRegistry(),
  names: ReadonlySet<string> = new Set(STAIR_TOOLSET),
  sessionTools: ReadonlySet<string> = new Set(OWN_TOOLS.map((t) => t.name)),
): ToolDescription[] {
  const fromRegistry = registry
    .toolDescriptions()
    .filter((t) => names.has(t.name))
    .map((t) => (t.readOnly ? t : { ...t, inputSchema: withDryRun(t.inputSchema) }));
  return [...fromRegistry, ...OWN_TOOLS.filter((t) => sessionTools.has(t.name))];
}

export class AiSession {
  private readonly registry: CommandRegistry;
  private readonly newId: IdGenerator;
  private readonly names: ReadonlySet<string>;
  private readonly own: ReadonlySet<string>;
  private readonly variant: VariantRef | undefined;
  private readonly prefix: string;
  private readonly watch: EditorWatch | undefined;
  private editor: Editor;
  private batch: { mark: HistoryMark; label: string } | null = null;
  private log = new WriteLog();
  /** Id vydaná během právě běžícího zápisu (záznam pro přehrání). */
  private recording: string[] | null = null;

  constructor(model: Model, options: AiSessionOptions = {}) {
    this.registry = options.registry ?? createCoreRegistry();
    const base = options.newId ?? (() => createGlobalId());
    this.newId = () => {
      const id = base();
      this.recording?.push(id);
      return id;
    };
    this.names = new Set(options.toolset ?? STAIR_TOOLSET);
    this.own = new Set(options.sessionTools ?? OWN_TOOLS.map((t) => t.name));
    this.variant = options.variant;
    this.watch = options.watch;
    this.prefix = options.stepPrefix ?? '';
    this.editor = options.editor ?? this.createEditor(model);
  }

  private createEditor(model: Model): Editor {
    const more = { ...(this.variant && { variant: this.variant }), ...(this.watch && { watch: this.watch }) };
    return new Editor(model, { registry: this.registry, newId: this.newId, ...more });
  }

  /** Zápisy, které změnily model (bez nanečisto, bez vrácených) – pro přehrání po Potvrdit (K6). */
  get writes(): AiWrite[] {
    return this.log.writes;
  }

  get model(): Model {
    return this.editor.model;
  }

  get batchOpen(): boolean {
    return this.batch !== null;
  }

  /** Název otevřené dávky, nebo null. */
  get batchLabel(): string | null {
    return this.batch?.label ?? null;
  }

  /** Zahodí otevřenou dávku (Přerušit, odpojení mostu – RC 6); vrátí její název, nebo null. */
  abortBatch(): string | null {
    const r = this.batch ? this.batchCall({ action: 'rollback' }) : null;
    return r?.ok ? (r.data as { rolledBack: string }).rolledBack : null;
  }

  /** Nahradí projekt (otevření souboru): historie a dávka se zahodí. */
  load(model: Model) {
    this.editor = this.createEditor(model);
    this.batch = null;
    this.log = new WriteLog();
  }

  /** Popisy nástrojů sady: z registru (zápisy s dryRun) a nástroje sezení. */
  tools(): ToolDescription[] {
    return aiTools(this.registry, this.names, this.own);
  }

  /** Zavolá nástroj; argumenty i výsledek jsou JSON. */
  call(name: string, args: unknown = {}): ToolReply {
    const params = (args ?? {}) as Record<string, unknown>;
    if (this.own.has(name) && name === 'ai.batch') return this.batchCall(params);
    if (this.own.has(name) && name === 'history.undo') return this.undo();
    if (this.own.has(name) && name === 'command.find')
      return { ok: true, data: findCommands(this.registry, params) };
    if (this.own.has(name) && name === 'command.run') return this.run(params);
    if (!this.names.has(name))
      return fail('unknown-tool', `Nástroj ${name} není v sadě (seznam nástrojů; jinak command_find)`);
    const { dryRun, ...rest } = params;
    return this.registry.getQuery(name)
      ? this.query(name, params)
      : this.safeWrite(name, rest, dryRun === true);
  }

  private query(name: string, params: Record<string, unknown>): ToolReply {
    const r = this.editor.query(name, params);
    return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.error };
  }

  /** command.run: libovolný příkaz nebo dotaz registru stejnou cestou jako nástroje sady. */
  private run(p: Record<string, unknown>): ToolReply {
    const { name: given, args = {}, dryRun, fields: _f, limit: _l, offset: _o, ...extra } = p;
    const bad = Object.keys(extra);
    if (bad.length)
      return fail('invalid-params', `${bad.join(', ')}: neznámý parametr (parametry příkazu patří do args)`);
    if (typeof given !== 'string' || !given) return fail('invalid-params', 'name: chybí jméno příkazu');
    const name = canonicalName(this.registry, given);
    if (!args || typeof args !== 'object' || Array.isArray(args))
      return fail('invalid-params', 'args: má být objekt s parametry příkazu');
    if (dryRun !== undefined && typeof dryRun !== 'boolean')
      return fail('invalid-params', 'dryRun: má být true / false');
    if (OWN_TOOLS.some((t) => t.name === name))
      return fail('invalid', `${name} je samostatný nástroj – volej ${toToolName(name)} přímo`);
    const shape = resultShape(p);
    if (typeof shape === 'string') return fail('invalid-params', shape);
    if (this.registry.getQuery(name)) {
      // Dotaz nemá co zkoušet nanečisto; mlčky spuštěný by vypadal jako výsledek zkoušky (MV1209-5).
      if (dryRun === true)
        return fail('invalid-params', `dryRun: ${name} je dotaz a model nemění – zavolej ho bez dryRun`);
      const r = this.query(name, args as Record<string, unknown>);
      return r.ok && shape ? shapeResult(r.data, shape) : r;
    }
    if (!this.registry.get(name))
      return fail(
        'unknown-tool',
        `Příkaz ${name} v registru není. Podobné: ${similarNames(this.registry, name).join(', ')} (command_find)`,
      );
    return this.safeWrite(name, args as Record<string, unknown>, dryRun === true);
  }

  /** Parametry v povoleném, ale vadném tvaru (definice šablony) mohou výpočet shodit: AI dostane důvod česky. */
  private safeWrite(name: string, rest: Record<string, unknown>, dryRun: boolean): ToolReply {
    const before = this.editor.model;
    try {
      return this.write(name, rest, dryRun);
    } catch (e) {
      // Chyba až po zápisu (nálezy kontroly) se nesmí hlásit jako „model se nezměnil“.
      if (this.editor.model !== before) throw e;
      this.recording = null;
      return fail('exception', failedText(name, e));
    }
  }

  private write(name: string, rest: Record<string, unknown>, dryRun: boolean): ToolReply {
    const before = this.editor.model;
    // Nanečisto se editoru nedotkne: v živém programu by jinak zmizel krok Znovu uživatele (RD-1).
    if (dryRun) {
      const t = this.editor.dryRun(name, rest);
      return t.result.ok
        ? this.written(t.result, before, t.model, true)
        : { ok: false, error: t.result.error };
    }
    const step = !this.batch && this.prefix ? this.editor.mark() : null;
    this.recording = [];
    const r = this.editor.execute(name, rest);
    const ids = this.recording;
    this.recording = null;
    if (!r.ok) return { ok: false, error: r.error };
    // Příkaz beze změny krok Zpět nemá (fronta 01-19), tak nepatří ani do záznamu zápisů.
    if (this.editor.model !== before) {
      this.log.add({ name, params: rest, ids });
      if (step) this.editor.squash(step, `${this.prefix}${this.registry.get(name)?.label ?? name}`);
    }
    return this.written(r, before, this.editor.model, false);
  }

  /** Odpověď zápisu: nové prvky, rozdíl, nálezy a upozornění. */
  private written(
    r: Extract<ExecuteResult, { ok: true }>,
    before: Model,
    after: Model,
    dryRun: boolean,
  ): ToolReply {
    return {
      ok: true,
      data: {
        created: r.created,
        ...r.output,
        ...(dryRun ? { dryRun: true } : {}),
        ...this.changes(before, after),
        ...(after === before ? { unchanged: UNCHANGED } : {}),
        ...(r.notes ? { notes: r.notes } : {}),
        ...(this.batch ? { batch: this.batch.label } : {}),
      },
    };
  }

  /** Rozdíl, změna nálezů a souhrn dotčených schodišť (výchozí `after` = současný model sezení). */
  changes(before: Model, after: Model = this.editor.model) {
    const diff = modelDiff(before, after);
    const touched = [...(diff.stairs?.added ?? []), ...(diff.stairs?.changed ?? [])];
    const stairs = touched.flatMap((id): StairLine[] => {
      const s = after.stairs[id];
      const g = s && stairGeometry(after, s);
      if (!g) return [];
      if (typeof g === 'string') return [{ id, error: g }];
      const label = stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread);
      return [{ id, label, perFlight: g.skeleton.flights.map((f) => f.risers) }];
    });
    return { diff, findings: findingsDelta(before, after), ...(stairs.length ? { stairs } : {}) };
  }

  private batchCall(p: Record<string, unknown>): ToolReply {
    const action = p['action'];
    if (action === 'begin') {
      if (this.batch)
        return fail('invalid', `Dávka „${this.batch.label}“ je otevřená – commit nebo rollback`);
      const label = typeof p['label'] === 'string' && p['label'] ? p['label'] : 'Úprava AI';
      this.batch = { mark: this.editor.mark(), label };
      this.log.begin();
      return { ok: true, data: { batch: label } };
    }
    if (action !== 'commit' && action !== 'rollback')
      return fail('invalid-params', 'action: begin / commit / rollback');
    const b = this.batch;
    if (!b) return fail('invalid', 'Žádná dávka není otevřená (ai.batch begin)');
    this.batch = null;
    if (action === 'rollback') {
      this.editor.rollback(b.mark);
      this.log.rollback();
      return { ok: true, data: { rolledBack: b.label } };
    }
    const report = this.changes(b.mark.model);
    const squashed = this.editor.squash(b.mark, `${this.prefix}${b.label}`);
    this.log.commit();
    return { ok: true, data: { committed: b.label, steps: squashed ? 1 : 0, ...report } };
  }

  private undo(): ToolReply {
    if (this.batch) return fail('invalid', 'Dávka je otevřená – ai.batch rollback ji zahodí celou');
    const label = this.editor.history.at(-1);
    const before = this.editor.model;
    if (!this.editor.undo()) return fail('invalid', 'Není co vracet');
    this.log.undo();
    return { ok: true, data: { undone: label, ...this.changes(before) } };
  }
}
