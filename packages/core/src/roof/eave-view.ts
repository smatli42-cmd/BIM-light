// Hrana okapu v pohledu (fronta-nalezu-2 DP-15): přechod horního líce roviny v čelo střechy. Obrys roviny
// (projection.ts) je silueta celých těles, hrana uvnitř ní by chyběla a šrafa krytiny by končila „nikde“. Kde je okap
// přerušený (otvor vikýře), hrana není.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { SectionRange } from '../section/types.ts';
import { elementFaces } from '../surface-pattern/faces.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { Roof } from './types.ts';

const EPS = 1;

/** Úseky vodorovné přímky `y` uvnitř plochy (i s dírami). */
function rowIntervals(region: readonly PlanePolygon[], y: number): [number, number][] {
  const xs = region
    .flatMap((g) => [g.outer, ...g.holes])
    .flatMap((r) =>
      r.flatMap((a, i) => {
        const b = r[(i + 1) % r.length] ?? a;
        return a.y > y === b.y > y ? [] : [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)];
      }),
    )
    .sort((a, b) => a - b);
  return xs.flatMap((x, i): [number, number][] =>
    i % 2 || xs[i + 1] === undefined ? [] : [[x, xs[i + 1] ?? x]],
  );
}

/** Úseky okapu roviny `plane` natočené k pozorovateli, v (u, z) výkresu; jen v pásmu a výšce pohledu. */
export function eaveEdges(
  model: Model,
  roof: Roof,
  plane: number,
  f: SectionFrame,
  part: SectionPart,
  range: SectionRange | null,
): ViewMark[] {
  const r = elementFaces(model, roof).find((x) => x.key === `plane:${plane}`);
  if (!r || r.n.x * f.look.x + r.n.y * f.look.y > -1e-3) return [];
  const low = Math.min(...r.region.flatMap((g) => g.outer.map((q) => q.y)));
  const z = r.origin.z + r.ev.z * low;
  if (range && (z < range.bottom || z > range.top)) return [];
  const far = part.d0 + (f.depth ?? Infinity);
  const at = (x: number) =>
    toFrame(f, {
      x: r.origin.x + r.eu.x * x + r.ev.x * low,
      y: r.origin.y + r.eu.y * x + r.ev.y * low,
    });
  return rowIntervals(r.region, low + 0.01).flatMap(([x0, x1]): ViewMark[] => {
    const [a, b] = [at(x0), at(x1)];
    const u0 = Math.max(part.u0, Math.min(a.u, b.u));
    const u1 = Math.min(part.u1, Math.max(a.u, b.u));
    if (u1 - u0 < EPS || Math.min(a.d, b.d) < part.d0 || Math.max(a.d, b.d) > far) return [];
    const points = [
      { x: u0, y: z },
      { x: u1, y: z },
    ];
    return [{ role: 'hrana tvaru', points, closed: false, dashed: false }];
  });
}
