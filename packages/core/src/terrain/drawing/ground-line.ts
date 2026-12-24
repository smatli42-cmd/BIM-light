// Čára terénu na výkrese řezu a pohledu (u, z): dělení podle domu a řezaných kusů, plocha pod čarou, ořez výškou.
import { clipRect, difference, rect, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { SectionRange } from '../../section/types.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import { crossings } from '../surface-cut.ts';
import { holeOf, type Hole } from './clip-line.ts';

export const BIG = 1e6;

/** Plocha mezi čarou a čarou o `depth` níž (pruh zeminy), nebo až dolů (`null` = vše pod terénem). */
export function under(line: readonly Vec2[], depth: number | null): Vec2[] {
  const [a, b] = [line[0], line.at(-1)];
  if (!a || !b || line.length < 2) return [];
  if (depth === null) return [...line, { x: b.x, y: -BIG }, { x: a.x, y: -BIG }];
  return [...line, ...[...line].reverse().map((p) => ({ x: p.x, y: p.y - depth }))];
}

/** Část čáry a kde leží: v domě, v řezaném kusu, nebo venku. */
export interface LinePart {
  readonly points: readonly Vec2[];
  readonly where: 'house' | 'piece' | 'ground';
}

const boxed = (h: Hole, a: Vec2, b: Vec2) =>
  Math.max(a.x, b.x) >= h.x0 - 1 && Math.min(a.x, b.x) <= h.x1 + 1 && Math.max(a.y, b.y) >= h.y0 - 1 && Math.min(a.y, b.y) <= h.y1 + 1; // prettier-ignore

/** Rozdělí čáru na hranách domu a řezaných kusů. */
export function splitLine(
  line: readonly Vec2[],
  house: readonly (readonly Vec2[])[],
  pieces: readonly (readonly Vec2[])[],
): LinePart[] {
  const [homes, solids] = [house.map(holeOf), pieces.map(holeOf)];
  const out: { points: Vec2[]; where: LinePart['where'] }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]] as [Vec2, Vec2];
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const [near, solid] = [homes, solids].map((list) => list.filter((h) => boxed(h, a, b))) as [Hole[], Hole[]]; // prettier-ignore
    const ts = [0, 1, ...[...near, ...solid].flatMap((h) => crossings(a, b, h.ring))].sort((p, q) => p - q);
    for (let k = 1; k < ts.length; k++) {
      const [s, t] = [ts[k - 1] as number, ts[k] as number];
      if (t - s < 1e-9) continue;
      const mid = at((s + t) / 2);
      const inside = (list: readonly Hole[]) => list.some((h) => pointInPolygon(mid, h.ring));
      const where = inside(near) ? 'house' : inside(solid) ? 'piece' : 'ground';
      const last = out.at(-1);
      if (last?.where === where) last.points.push(at(t));
      else out.push({ where, points: [at(s), at(t)] });
    }
  }
  return out;
}

/** Čára v rozsahu výšky výkresu. */
export function cropLine(line: readonly Vec2[], range: SectionRange | null): Vec2[][] {
  if (!range) return [[...line]];
  const box = rect(-BIG, range.bottom, BIG, range.top);
  return splitLine(line, [box], [])
    .filter((p) => p.where === 'house')
    .map((p) => [...p.points]);
}

/** Plocha pod čarou bez domu a řezaných kusů, v rozsahu výšky. */
export function groundShapes(
  line: readonly Vec2[],
  depth: number | null,
  without: readonly (readonly Vec2[])[],
  range: SectionRange | null,
): PlanePolygon[] {
  const outer = under(line, depth);
  if (outer.length < 4) return [];
  const [xs, ys] = [outer.map((p) => p.x), outer.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const near = without.filter((r) => r.some((p) => p.x >= x0) && r.some((p) => p.x <= x1) && r.some((p) => p.y >= y0) && r.some((p) => p.y <= y1)); // prettier-ignore
  const left = difference([{ outer, holes: [] }], near);
  return range ? clipRect(left, rect(-BIG, range.bottom, BIG, range.top)) : left;
}
