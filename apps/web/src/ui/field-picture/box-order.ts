// Pořadí kreslení kvádrů odzadu dopředu – přesné, bez dělení stěn na kousky (render-solids.ts, `ordered`).
// Dva kvádry s rovnoběžnými hranami, které se neprotínají, vždy odděluje rovina kolmá k některé ose: ten za
// rovinou (dál od pozorovatele) nemůže druhý zakrýt, a kreslí se tedy dřív.
import type { P3 } from './solids.ts';

export interface Box3 {
  readonly min: P3;
  readonly max: P3;
}

/** −1 = `a` se kreslí dřív, 1 = `b` dřív, 0 = na pořadí nezáleží. `view` = směr k pozorovateli v osách kvádrů. */
export function boxBefore(a: Box3, b: Box3, view: P3): -1 | 0 | 1 {
  let first = false;
  let last = false;
  let best = -Infinity;
  let near: -1 | 1 = -1;
  for (const i of [0, 1, 2] as const) {
    for (const [lo, hi, s] of [
      [a, b, 1],
      [b, a, -1],
    ] as const) {
      const gap = hi.min[i] - lo.max[i];
      const loFirst = view[i] * s > 0;
      // Kvádry, které se trochu protínají (parapet v omítce): platí osa s nejmenším průnikem.
      if (gap > best && Math.abs(view[i]) > 1e-9) [best, near] = [gap, loFirst ? -1 : 1];
      if (gap < -1e-6 || Math.abs(view[i]) < 1e-9) continue;
      if (loFirst) first = true;
      else last = true;
    }
  }
  if (first && last) return 0;
  if (first) return -1;
  return last ? 1 : near;
}

const middle = (b: Box3, view: P3) =>
  ([0, 1, 2] as const).reduce<number>((s, i) => s + ((b.min[i] + b.max[i]) / 2) * view[i], 0);

/** Indexy kvádrů odzadu dopředu. */
export function orderBoxes(boxes: readonly Box3[], view: P3): number[] {
  const behind = boxes.map((b) => {
    const list = boxes.map((a, j) => (a !== b && boxBefore(a, b, view) < 0 ? j : -1));
    return list.filter((j) => j >= 0);
  });
  const left = new Set(boxes.keys());
  const depth = boxes.map((b) => middle(b, view));
  const out: number[] = [];
  while (left.size) {
    const list = [...left].sort((a, b) => (depth[a] ?? 0) - (depth[b] ?? 0));
    // Bez cyklu se vždy najde kvádr, za kterým už nic nezbývá; jinak ten nejvzdálenější.
    const next = list.find((i) => !behind[i]?.some((j) => left.has(j))) ?? (list[0] as number);
    left.delete(next);
    out.push(next);
  }
  return out;
}
