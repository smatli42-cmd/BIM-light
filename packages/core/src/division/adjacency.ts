// Sousedství buněk přes hranu (ne jen rohem) – sloučit jde jen souvislé díly (Rozhodl Code 4 návrhu
// dělení ploch), čára rozdělí díl na souvislé kusy.
import type { RunLayout } from './layout.ts';
import { EPS, type Seg } from './segments.ts';

/** Leží hrana mezi políčky na některé z úseček `on`? */
function onSeg(on: readonly Seg[], dir: 'v' | 'h', pos: number, mid: number): boolean {
  return on.some((s) => s.dir === dir && Math.abs(s.pos - pos) <= EPS && mid > s.a - EPS && mid < s.b + EPS);
}

/** Dvojice sousedních buněk (indexy `grid.cells`); hrany na úsečkách `barrier` se nepočítají. */
export function neighbours(l: RunLayout, barrier: readonly Seg[] = []): [number, number][] {
  const g = l.grid;
  const out = new Map<string, [number, number]>();
  const add = (a: number, b: number) => {
    if (a < 0 || b < 0 || a === b) return;
    const [x, y] = a < b ? [a, b] : [b, a];
    out.set(`${x}/${y}`, [x, y]);
  };
  for (let i = 0; i + 1 < g.xs.length; i++)
    for (let j = 0; j + 1 < g.ys.length; j++) {
      const here = g.at[i]?.[j] ?? -1;
      const um = ((g.xs[i] as number) + (g.xs[i + 1] as number)) / 2;
      const vm = ((g.ys[j] as number) + (g.ys[j + 1] as number)) / 2;
      if (i + 2 < g.xs.length && !onSeg(barrier, 'v', g.xs[i + 1] as number, vm))
        add(here, g.at[i + 1]?.[j] ?? -1);
      if (j + 2 < g.ys.length && !onSeg(barrier, 'h', g.ys[j + 1] as number, um))
        add(here, g.at[i]?.[j + 1] ?? -1);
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
