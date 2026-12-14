// Sousedství buněk přes hranu (ne jen rohem) – sloučit jde jen souvislé díly (Rozhodl Code 4 návrhu
// dělení ploch), čára rozdělí díl na souvislé kusy.
import type { RunLayout } from './layout.ts';
import type { Seg } from './segments.ts';

/** Dvojice sousedních buněk (indexy `grid.cells`); hrany na úsečkách `barrier` se nepočítají. */
export function neighbours(l: RunLayout, barrier: readonly Seg[] = []): [number, number][] {
  const g = l.grid;
  const stop = new Set(barrier.map((s) => s.id));
  const out = new Map<string, [number, number]>();
  for (const k of g.links) {
    if (k.seg !== null && stop.has(k.seg)) continue;
    const a = g.cellOf[k.a] ?? -1;
    const b = g.cellOf[k.b] ?? -1;
    if (a < 0 || b < 0 || a === b) continue;
    const [x, y] = a < b ? [a, b] : [b, a];
    out.set(`${x}/${y}`, [x, y]);
  }
  return [...out.values()];
}

/** Souvislé skupiny buněk z `set` (indexy) podle sousedství `pairs`. */
export function components(set: readonly number[], pairs: readonly [number, number][]): number[][] {
  const inSet = new Set(set);
  const adj = new Map<number, number[]>();
  for (const [a, b] of pairs) {
    if (!inSet.has(a) || !inSet.has(b)) continue;
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  const seen = new Set<number>();
  const out: number[][] = [];
  for (const s of set) {
    if (seen.has(s)) continue;
    const comp: number[] = [];
    const stack = [s];
    seen.add(s);
    while (stack.length) {
      const c = stack.pop() as number;
      comp.push(c);
      for (const n of adj.get(c) ?? []) {
        if (seen.has(n)) continue;
        seen.add(n);
        stack.push(n);
      }
    }
    out.push(comp.sort((a, b) => a - b));
  }
  return out;
}
