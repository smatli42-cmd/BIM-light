// Zátěžová zkouška historie: náhodné příkazy, zkouška nanečisto a dávky AI (potvrzené i zahozené); model se po každém
// kroku porovná do písmene se zápisem v JSON a na konci se projde celé Zpět a celé Znovu.
import { AiSession } from '../../ai-session/session.ts';
import { Editor } from '../../commands/editor.ts';
import { createCoreRegistry } from '../../commands/all.ts';
import type { Model } from '../../model/types.ts';
import { rng, type Rng } from '../../standards/fuzz.ts';
import type { Corpus } from './corpus.ts';
import { nextStep, stepIds } from './run.ts';

const REGISTRY = createCoreRegistry();
const text = (m: Model) => JSON.stringify(m);

export interface ChainResult {
  readonly problems: readonly string[];
  /** Kolik kroků Zpět vzniklo, kolik příkazů bylo odmítnuto a kolik dávek zahozeno. */
  readonly steps: number;
  readonly refused: number;
  readonly rolledBack: number;
}

class Chain {
  readonly problems: string[] = [];
  refused = 0;
  rolledBack = 0;
  private n = 0;
  private readonly ai: AiSession;
  private readonly editor: Editor;
  /** Zápis modelu po každém kroku Zpět; poslední = současný stav. */
  private readonly states: string[];

  constructor(
    base: Model,
    private readonly corpus: Corpus,
    private readonly seed: number,
    private readonly r: Rng,
  ) {
    this.editor = new Editor(base, { registry: REGISTRY, newId: stepIds(1) });
    const toolset = REGISTRY.list().map((c) => c.name);
    this.ai = new AiSession(base, { registry: REGISTRY, editor: this.editor, toolset });
    this.states = [text(base)];
  }

  get steps(): number {
    return this.states.length - 1;
  }

  private same(what: string, want: string | undefined) {
    if (text(this.ai.model) !== want) this.problems.push(`${what} (semínko ${this.seed}, krok ${this.n})`);
  }

  private call(name: string, args: object) {
    return this.ai.call(name, args);
  }

  /** Jeden náhodný příkaz; `dryRun` = nanečisto. Odmítnutý ani zkušební model nezmění. */
  private command(dryRun: boolean) {
    const o = { base: this.ai.model, corpus: this.corpus, seed: this.seed, steps: 1 };
    const s = nextStep(this.ai.model, this.r, o, ++this.n);
    const before = text(this.ai.model);
    const sent = JSON.stringify(s.params);
    const reply = this.call(s.name, { ...(s.params as object), ...(dryRun ? { dryRun } : {}) });
    if (!reply.ok) this.refused++;
    if (!reply.ok || dryRun)
      this.same(`${s.name}: ${reply.ok ? 'nanečisto' : 'odmítnutý'} změnil model`, before);
    if (JSON.stringify(s.params) !== sent) this.problems.push(`${s.name}: změnil své parametry`);
  }

  private batch() {
    const before = text(this.ai.model);
    this.call('ai.batch', { action: 'begin' });
    for (let i = 0; i < 3; i++) this.command(false);
    const back = this.r() < 0.5;
    this.call('ai.batch', { action: back ? 'rollback' : 'commit' });
    if (!back) return;
    this.rolledBack++;
    this.same('zahozená dávka nevrátila model', before);
  }

  /** Jeden náhodný tah a kontrola, že přibyl nejvýš jeden krok Zpět. */
  move() {
    const roll = this.r();
    if (roll < 0.15) this.command(true);
    else if (roll < 0.35) this.batch();
    else this.command(false);
    const now = text(this.ai.model);
    if (now !== this.states.at(-1)) this.states.push(now);
  }

  /** Zpět až na začátek a Znovu až na konec. */
  walk() {
    const [undo, redo] = [() => this.editor.undo(), () => this.editor.redo()];
    for (let i = this.steps - 1; i >= 0; i--) {
      if (!undo())
        return void this.problems.push(`Zpět skončilo ${i + 1} kroků před začátkem (${this.seed})`);
      this.same(`Zpět na stav ${i}`, this.states[i]);
    }
    if (undo()) this.problems.push(`Zpět má krok navíc (${this.seed})`);
    for (let i = 1; i <= this.steps; i++) {
      if (!redo()) return void this.problems.push(`Znovu skončilo na stavu ${i - 1} (${this.seed})`);
      this.same(`Znovu na stav ${i}`, this.states[i]);
    }
    if (redo()) this.problems.push(`Znovu má krok navíc (${this.seed})`);
  }
}

export function historyChain(base: Model, corpus: Corpus, seed: number, moves: number): ChainResult {
  const c = new Chain(base, corpus, seed, rng(seed));
  for (let i = 0; i < moves; i++) c.move();
  c.walk();
  const { problems, steps, refused, rolledBack } = c;
  return { problems, steps, refused, rolledBack };
}
