// Zátěžová zkouška: náhodná posloupnost příkazů nad ukázkovým domem s kontrolou po každém kroku. Vše řídí
// semínko, takže každý nález jde zopakovat; `replay` přehraje i zkrácenou posloupnost se stejnými id.
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { globalIdFromBytes, type IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { pick, rng, type Rng } from '../../standards/fuzz.ts';
import {
  crash,
  firstDiff,
  freezer,
  integrityOf,
  outputProblems,
  sameData,
  soundness,
  type Output,
  type Problem,
} from './checks.ts';
import { fromTemplate, type Corpus } from './corpus.ts';
import { randomParams } from './params.ts';
import { StaleCheck, type StaleOptions } from './stale.ts';

export interface Step {
  /** Pořadí v původní posloupnosti: id nových prvků na něm závisí, zkrácením se nezmění. */
  readonly n: number;
  readonly name: string;
  readonly params: unknown;
}

export interface Found extends Problem {
  readonly step: Step | null;
}

export interface RunOptions {
  readonly base: Model;
  readonly corpus: Corpus;
  readonly seed: number;
  readonly steps: number;
  readonly outputs?: readonly Output[];
  /** Po kolika krocích počítat výstupy (kresby, 3D, IFC); 0 = jen na konci. */
  readonly drawEvery?: number;
  /** Příkazy, které se nemají volat (známý nález). */
  readonly skip?: ReadonlySet<string>;
  /** Jen příkazy, které projdou sítem (zkouška jedné oblasti). */
  readonly only?: (name: string) => boolean;
  /** Po každém kroku porovnat výstupy s pamětí a výpočet od začátku (stale.ts). */
  readonly stale?: boolean | StaleOptions;
  /** Zavolá se před každým krokem (dlouhý běh si zapíše, u čeho je). */
  readonly onStep?: (s: Step) => void;
}

export interface RunResult {
  readonly steps: readonly Step[];
  readonly found: readonly Found[];
  /** Kolikrát příkaz prošel a kolikrát byl odmítnut. */
  readonly tally: ReadonlyMap<string, readonly [ok: number, no: number]>;
  readonly model: Model;
}

/** Id nových prvků kroku `n`: stejná při každém přehrání, i když se jiné kroky vynechají. */
export function stepIds(n: number): IdGenerator {
  let k = 0;
  return () => {
    k++;
    const b = [2, 0, 0, 0, 0, 0, 0, 0, n >>> 16, (n >>> 8) & 255, n & 255, 0, 0, k >>> 16, (k >>> 8) & 255];
    return globalIdFromBytes([...b, k & 255]);
  };
}

const REGISTRY = createCoreRegistry();
const COMMANDS = REGISTRY.list();
const QUERIES = REGISTRY.listQueries();

/** Editor s kontrolami; jeden krok = příkaz, náhled, Zpět a Znovu, celistvost, uložení a otevření. */
class Checked {
  private ids: IdGenerator = stepIds(0);
  private readonly freeze = freezer();
  private issues: ReadonlySet<string>;
  readonly editor: Editor;

  constructor(base: Model) {
    this.editor = new Editor(this.freeze(base), { registry: REGISTRY, newId: () => this.ids() });
    this.issues = integrityOf(base);
  }

  /** null = v pořádku; `ok` říká, zda příkaz prošel. */
  step(s: Step): { ok: boolean; problem: Problem | null } {
    const { editor } = this;
    const before = editor.model;
    try {
      this.ids = stepIds(s.n);
      const preview = editor.preview(s.name, this.freeze(s.params));
      this.ids = stepIds(s.n);
      const r = editor.execute(s.name, s.params);
      const after = this.freeze(editor.model);
      if (!r.ok) return { ok: false, problem: refused(before, after, preview, s.params) };
      return { ok: true, problem: this.accepted(before, after, preview) };
    } catch (e) {
      return { ok: false, problem: crash('pád příkazu', e) };
    }
  }

  /** Krok bez kontrol (zkracování: kroky před tím posledním). */
  plain(s: Step): boolean {
    this.ids = stepIds(s.n);
    try {
      return this.editor.execute(s.name, this.freeze(s.params)).ok;
    } catch {
      return false;
    }
  }

  /** Nálezy celistvosti, které tu jsou už před sledovaným krokem. */
  settle() {
    this.issues = integrityOf(this.freeze(this.editor.model));
  }

  private accepted(before: Model, after: Model, preview: Model | null): Problem | null {
    const { editor } = this;
    if (preview === null) return { kind: 'náhled', message: 'příkaz prošel, náhled ho odmítl' };
    if (!sameData(preview, after))
      return { kind: 'náhled', message: `náhled se liší od provedení v ${firstDiff(preview, after)}` };
    if (after === before) return null;
    if (!editor.undo() || editor.model !== before) return { kind: 'Zpět', message: 'nevrátí předchozí stav' };
    if (!editor.redo() || editor.model !== after)
      return { kind: 'Znovu', message: 'nevrátí následující stav' };
    const sound = soundness(this.issues, after);
    this.issues = sound.issues;
    return sound.problem;
  }
}

function refused(before: Model, after: Model, preview: Model | null, params: unknown): Problem | null {
  if (after !== before) return { kind: 'odmítnutí', message: 'odmítnutý příkaz změnil model' };
  // Body [x, y] převádí jen `execute`; generátor je nepoužívá, náhled má tedy odmítnout totéž.
  return preview ? { kind: 'náhled', message: `příkaz odmítnut, náhled prošel ${typeof params}` } : null;
}

/** Míří krok na prvek, který v modelu není? (příkaz by se jen odmítl) */
const blind = (params: unknown) => JSON.stringify(params)?.includes('"neexistuje"') ?? false;

export function nextStep(m: Model, r: Rng, o: RunOptions, n: number): Step {
  const { only = () => true } = o;
  const names = [...o.corpus.keys()].filter(only);
  const commands = o.only ? COMMANDS.filter((c) => only(c.name)) : COMMANDS;
  for (let tries = 0; ; tries++) {
    const known = names.length > 0 && r() < 0.6;
    const cmd = known ? null : pick(r, commands);
    const name = cmd ? cmd.name : pick(r, names);
    if (o.skip?.has(name)) continue;
    const samples = o.corpus.get(name) ?? [];
    const own = cmd && (samples.length === 0 || r() < 0.6);
    const params = own
      ? randomParams(m, name, cmd.params, r)
      : fromTemplate(m, pick(r, samples), r, r() < 0.6);
    // Prvek daného druhu v domě není: většinou se zkusí jiný příkaz, občas se neexistující id nechá schválně.
    if (tries < 20 && blind(params) && r() < 0.95) continue;
    return { n, name, params };
  }
}

/** Náhodný dotaz: jen čte, chybu hlásí řádně, výsledek jde zapsat do JSON bez nečísel. */
function queryProblem(ed: Editor, r: Rng, n: number): Found | null {
  const q = pick(r, QUERIES);
  const step = { n, name: q.name, params: randomParams(ed.model, q.name, q.params, r) };
  try {
    ed.query(step.name, step.params);
    return null;
  } catch (e) {
    return { ...crash('pád dotazu', e), step };
  }
}

/** Výstupy po kroku, po Zpět a znovu po Znovu: s pamětí stejné jako od začátku. */
const staleAfter = (stale: StaleCheck, before: Model, after: Model): Problem | null =>
  before === after ? null : (stale.check(after) ?? stale.check(before) ?? stale.check(after));

/** Jedna posloupnost ze semínka. Skončí po prvním porušení modelu; pády výstupů a dotazů jen zapisuje. */
export function stressRun(o: RunOptions): RunResult {
  const r = rng(o.seed);
  const c = new Checked(o.base);
  const [steps, found]: [Step[], Found[]] = [[], []];
  const tally = new Map<string, [number, number]>();
  const stale = o.stale ? new StaleCheck(o.stale === true ? {} : o.stale) : null;
  stale?.warm(o.base);
  for (let n = 1; n <= o.steps; n++) {
    const s = nextStep(c.editor.model, r, o, n);
    o.onStep?.(s);
    const before = c.editor.model;
    const { ok, problem: broken } = c.step(s);
    const problem = broken ?? (ok && stale ? staleAfter(stale, before, c.editor.model) : null);
    const t = tally.get(s.name) ?? [0, 0];
    t[ok ? 0 : 1]++;
    tally.set(s.name, t);
    if (ok) steps.push(s);
    if (problem) {
      if (!ok) steps.push(s);
      found.push({ ...problem, step: s });
      return { steps, found, tally, model: before };
    }
    const q = queryProblem(c.editor, r, n);
    if (q) found.push(q);
    if (n === o.steps || (o.drawEvery && n % o.drawEvery === 0)) {
      const bad = outputProblems(c.editor.model, o.outputs);
      found.push(...bad.map((p) => ({ ...p, step: null })));
      if (bad.length) break;
    }
  }
  return { steps, found, tally, model: c.editor.model };
}

/**
 * Přehraje danou posloupnost. S `outputs` hledá pády výstupů na konci, bez nich porušení v posledním kroku
 * (předchozí kroky jen provede – zkracování jich přehraje stovky).
 */
export function replay(base: Model, steps: readonly Step[], outputs: readonly Output[] | null): Found[] {
  const c = new Checked(base);
  const last = outputs ? undefined : steps.at(-1);
  for (const s of last ? steps.slice(0, -1) : steps) c.plain(s);
  if (outputs) return outputProblems(c.editor.model, outputs).map((p) => ({ ...p, step: null }));
  if (!last) return [];
  c.settle();
  const { problem } = c.step(last);
  return problem ? [{ ...problem, step: last }] : [];
}

/** Přehraje posloupnost a porovná mezipaměti po posledním kroku (předtím se jen plní). */
export function replayStale(base: Model, steps: readonly Step[], o: StaleOptions = {}): Found[] {
  const c = new Checked(base);
  const stale = new StaleCheck(o);
  stale.warm(base);
  let before = base;
  for (const s of steps) {
    before = c.editor.model;
    if (c.plain(s)) stale.warm(c.editor.model);
  }
  const problem = staleAfter(stale, before, c.editor.model);
  return problem ? [{ ...problem, step: steps.at(-1) ?? null }] : [];
}

/** Model po dané posloupnosti (bez kontrol). */
export function modelAfter(base: Model, steps: readonly Step[]): Model {
  const c = new Checked(base);
  for (const s of steps) c.plain(s);
  return c.editor.model;
}
