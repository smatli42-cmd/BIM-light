// Zátěžová zkouška: zkrácení nalezené posloupnosti na nejmenší příklad se stejným otiskem nálezu
// (vynechávání kroků po blocích, pak vynechávání nepovinných parametrů).
import type { Model } from '../../model/types.ts';
import { signature, type Output, type Problem } from './checks.ts';
import { crossProblems } from './cross.ts';
import { modelAfter, replay, replayStale, type Step } from './run.ts';

type Fails = (steps: readonly Step[]) => boolean;

function dropSteps(steps: readonly Step[], fails: Fails): readonly Step[] {
  let cur = steps;
  for (let size = Math.ceil(cur.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
    let i = 0;
    while (i < cur.length) {
      const next = [...cur.slice(0, i), ...cur.slice(i + size)];
      if (next.length < cur.length && fails(next)) cur = next;
      else i += size;
    }
  }
  return cur;
}

function dropParams(steps: readonly Step[], fails: Fails): readonly Step[] {
  let cur = steps;
  for (let i = 0; i < cur.length; i++) {
    const p = cur[i]?.params;
    if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
    for (const key of Object.keys(p)) {
      const step = cur[i] as Step;
      const { [key]: _gone, ...rest } = step.params as Record<string, unknown>;
      const next = cur.map((s, k) => (k === i ? { ...step, params: rest } : s));
      if (fails(next)) cur = next;
    }
  }
  return cur;
}

/** Nejmenší posloupnost, která dá nález se stejným otiskem; když se nezopakuje, vrátí null. */
export function shrink(
  base: Model,
  steps: readonly Step[],
  problem: Problem,
  outputs: readonly Output[] = [],
): readonly Step[] | null {
  const want = signature(problem);
  const draws = problem.kind.startsWith('výstup');
  const again = (s: readonly Step[]) =>
    problem.kind.startsWith('mezipaměť')
      ? replayStale(base, s, { deep: problem.kind.startsWith('mezipaměť dotaz') })
      : replay(base, s, draws ? outputs : null);
  const fails: Fails = (s) => again(s).some((p) => signature(p) === want);
  return fails(steps) ? dropParams(dropSteps(steps, fails), fails) : null;
}

/** Totéž pro nález mezi projekty (kopie, šablona, převzetí nastavení): `other` je druhý projekt. */
export function shrinkCross(
  base: Model,
  other: Model,
  steps: readonly Step[],
  problem: Problem,
  seed: number,
): readonly Step[] | null {
  const want = signature(problem);
  const fails: Fails = (s) =>
    crossProblems(modelAfter(base, s), other, s, seed).some((p) => signature(p) === want);
  return fails(steps) ? dropSteps(steps, fails) : null;
}
