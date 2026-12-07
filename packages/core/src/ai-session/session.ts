// Sezení AI nad jedním projektem (etapa K0): drží editor (model a Zpět), volá nástroje kurátorované sady přes
// registr (základy 6, 15) a odpovídá podle zásad návrhu (část 3): každý zápis vrátí stručný rozdíl a nálezy
// kontroly – co přibylo a co zmizelo; zápis jde pustit nanečisto (dryRun); dávka = jeden krok Zpět.
// Bez souborů a sítě (základy 9, 13) – soubor otevírá a ukládá most k AI (packages/mcp), později okno v aplikaci.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor, type HistoryMark } from '../commands/editor.ts';
import type { CommandRegistry, ToolDescription } from '../commands/registry.ts';
import { createGlobalId } from '../ids/global-id.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stepsLabel } from '../stair/calc.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { findingsDelta, modelDiff } from './diff.ts';
import { SESSION_TOOLS, STAIR_TOOLSET, withDryRun } from './toolset.ts';

export interface ToolReply {
  readonly ok: boolean;
  readonly data?: unknown;
  readonly error?: { readonly code: string; readonly message: string };
}

export interface AiSessionOptions {
  readonly registry?: CommandRegistry;
  readonly newId?: IdGenerator;
  readonly toolset?: readonly string[];
}

type StairLine = { id: string; error: string } | { id: string; label: string; perFlight: number[] };

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

/** Nástroje sady pro AI bez otevřeného projektu (seznam pro klienta MCP). */
export function aiTools(
  registry: CommandRegistry = createCoreRegistry(),
  names: ReadonlySet<string> = new Set(STAIR_TOOLSET),
): ToolDescription[] {
  const fromRegistry = registry
    .toolDescriptions()
    .filter((t) => names.has(t.name))
    .map((t) => (t.readOnly ? t : { ...t, inputSchema: withDryRun(t.inputSchema) }));
  return [...fromRegistry, ...SESSION_TOOLS];
}

export class AiSession {
  private readonly registry: CommandRegistry;
  private readonly newId: IdGenerator;
  private readonly names: ReadonlySet<string>;
  private editor: Editor;
  private batch: { mark: HistoryMark; label: string } | null = null;

  constructor(model: Model, options: AiSessionOptions = {}) {
    this.registry = options.registry ?? createCoreRegistry();
    this.newId = options.newId ?? (() => createGlobalId());
    this.names = new Set(options.toolset ?? STAIR_TOOLSET);
    this.editor = new Editor(model, { registry: this.registry, newId: this.newId });
  }

  get model(): Model {
    return this.editor.model;
  }

  get batchOpen(): boolean {
    return this.batch !== null;
  }

  /** Nahradí projekt (otevření souboru): historie a dávka se zahodí. */
  load(model: Model) {
    this.editor = new Editor(model, { registry: this.registry, newId: this.newId });
    this.batch = null;
  }

  /** Popisy nástrojů sady: z registru (zápisy s dryRun) a nástroje sezení. */
  tools(): ToolDescription[] {
    return aiTools(this.registry, this.names);
  }

  /** Zavolá nástroj; argumenty i výsledek jsou JSON. */
  call(name: string, args: unknown = {}): ToolReply {
    const params = (args ?? {}) as Record<string, unknown>;
    if (name === 'ai.batch') return this.batchCall(params);
    if (name === 'history.undo') return this.undo();
    if (!this.names.has(name)) return fail('unknown-tool', `Nástroj ${name} není v sadě (seznam nástrojů)`);
    if (this.registry.getQuery(name)) {
      const r = this.editor.query(name, params);
      return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.error };
    }
    return this.write(name, params);
  }

  private write(name: string, params: Record<string, unknown>): ToolReply {
    const { dryRun, ...rest } = params;
    const before = this.editor.model;
    const mark = dryRun === true ? this.editor.mark() : null;
    const r = this.editor.execute(name, rest);
    if (!r.ok) {
      if (mark) this.editor.rollback(mark);
      return { ok: false, error: r.error };
    }
    const after = this.editor.model;
    if (mark) this.editor.rollback(mark);
    return {
      ok: true,
      data: {
        created: r.created,
        ...(mark ? { dryRun: true } : {}),
        ...this.report(before, after),
        ...(r.notes ? { notes: r.notes } : {}),
        ...(this.batch ? { batch: this.batch.label } : {}),
      },
    };
  }

  /** Rozdíl, změna nálezů a souhrn dotčených schodišť. */
  private report(before: Model, after: Model) {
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
      return { ok: true, data: { batch: label } };
    }
    if (action !== 'commit' && action !== 'rollback')
      return fail('invalid-params', 'action: begin / commit / rollback');
    const b = this.batch;
    if (!b) return fail('invalid', 'Žádná dávka není otevřená (ai.batch begin)');
    this.batch = null;
    if (action === 'rollback') {
      this.editor.rollback(b.mark);
      return { ok: true, data: { rolledBack: b.label } };
    }
    const report = this.report(b.mark.model, this.editor.model);
    const squashed = this.editor.squash(b.mark, b.label);
    return { ok: true, data: { committed: b.label, steps: squashed ? 1 : 0, ...report } };
  }

  private undo(): ToolReply {
    if (this.batch) return fail('invalid', 'Dávka je otevřená – ai.batch rollback ji zahodí celou');
    const label = this.editor.history.at(-1);
    const before = this.editor.model;
    if (!this.editor.undo()) return fail('invalid', 'Není co vracet');
    return { ok: true, data: { undone: label, ...this.report(before, this.editor.model) } };
  }
}
