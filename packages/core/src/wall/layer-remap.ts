// Hranice vrstev po změně skladby nebo typu stěny: která hranice nové skladby je ta, ke které vedla kóta.
import type { WallLayer } from '../wall-type/types.ts';

const same = (a: WallLayer | undefined, b: WallLayer | undefined): boolean =>
  !!a && !!b && a.materialId === b.materialId && a.function === b.function;
const core = (l: WallLayer | undefined): boolean => l?.function === 'core';

/**
 * Nové pořadí hranice `b` (1 … počet vrstev − 1), nebo null = hranice zanikla. Přednost má hranice mezi stejnými
 * vrstvami, pak týž líc jádra, pak hranice, u které zůstala aspoň jedna z vrstev.
 */
export function remapBoundary(
  before: readonly WallLayer[],
  after: readonly WallLayer[],
  b: number,
): number | null {
  const alike = before.length === after.length && before.every((l, i) => l.function === after[i]?.function);
  if (alike) return b < after.length ? b : null;
  const [p, q] = [before[b - 1], before[b]];
  const edge = core(p) !== core(q);
  const score = (c: number): number => {
    const [x, y] = [after[c - 1], after[c]];
    if (same(p, x) && same(q, y)) return 3;
    if (edge) return core(p) === core(x) && core(q) === core(y) ? 2 : 0;
    return same(p, x) || same(q, y) ? 1 : 0;
  };
  const found = after
    .slice(1)
    .map((_, i) => ({ c: i + 1, v: score(i + 1) }))
    .filter((x) => x.v > 0)
    .sort((x, y) => y.v - x.v || Math.abs(x.c - b) - Math.abs(y.c - b));
  return found[0]?.c ?? null;
}
