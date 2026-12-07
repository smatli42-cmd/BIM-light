// Spuštění sady zkušebních zadání bez AI (deterministický test, že nástroje mostu stačí).
import { Bridge } from '../src/bridge.ts';
import { CASES, Expect, openSample, type EvalCase } from './cases.ts';
import { Player, ToolError } from './harness.ts';

export interface EvalResult {
  readonly id: string;
  readonly ok: boolean;
  readonly problems: readonly string[];
  /** Nástroje v pořadí volání. */
  readonly calls: readonly string[];
  readonly images: readonly { name: string; png: Buffer }[];
}

export function runCase(c: EvalCase, dir?: string): EvalResult {
  const p = new Player(new Bridge());
  const e = new Expect();
  try {
    const env = openSample(p, c.sample, c.id, dir);
    c.solve(p, e, env);
  } catch (err) {
    if (!(err instanceof ToolError)) throw err;
    e.problems.push(`chyba nástroje ${err.message}`);
  }
  return { id: c.id, ok: e.problems.length === 0, problems: e.problems, calls: p.log, images: p.images };
}

export const runAll = (dir?: string): EvalResult[] => CASES.map((c) => runCase(c, dir));
