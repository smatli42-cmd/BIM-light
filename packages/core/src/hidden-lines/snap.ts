// Přichycení krajů barevných ploch na kresbu: rohy a čáry kresby a rozhraní povrchů, kde se čára nekreslí.
import type { Vec2 } from '../geometry/index.ts';
import { contourEdges, nextCorner } from '../mesh/contour-edges.ts';
import { project } from './candidates.ts';
import type { Chain } from './chain-lines.ts';
import type { LineScene } from './types.ts';

/** Bod úsečky nejblíž k `p`. */
function onSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return { x: a.x + dx * t, y: a.y + dy * t };
}

export type Side = readonly [Vec2, Vec2];

/** Přichytí bod na kresbu: na roh čáry do dosahu `reach`, jinak na čáru do dosahu `aside`. */
export function snapper(
  chains: readonly Chain[],
  guides: readonly Side[],
  reach: number,
  aside: number,
): (p: Vec2) => Vec2 {
  const corners = new Map<string, Vec2[]>();
  const sides = new Map<string, Side[]>();
  const size = 4 * reach;
  const key = (x: number, y: number) => `${Math.floor(x / size)},${Math.floor(y / size)}`;
  const add = <T>(to: Map<string, T[]>, k: string, v: T) => {
    const list = to.get(k);
    if (!list) to.set(k, [v]);
    else if (list[list.length - 1] !== v) list.push(v);
  };
  const along = (side: Side) => {
    const [p, q] = side;
    const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / size) || 1;
    for (let k = 0; k <= n; k++)
      add(sides, key(p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n), side);
  };
  for (const c of chains)
    c.points.forEach((p, i) => {
      add(corners, key(p.x, p.y), p);
      const q = c.points[i + 1] ?? (c.closed ? c.points[0] : undefined);
      if (!q) return;
      along([p, q]);
    });
  guides.forEach(along);
  return (p) => {
    let [toCorner, corner, toSide, side] = [reach, null as Vec2 | null, aside, p];
    const dist = (q: Vec2) => Math.hypot(q.x - p.x, q.y - p.y);
    const seen = new Set([-reach, reach].flatMap((x) => [-reach, reach].map((y) => key(p.x + x, p.y + y))));
    for (const k of seen) {
      for (const q of corners.get(k) ?? []) if (dist(q) < toCorner) [toCorner, corner] = [dist(q), q];
      for (const [a, b] of sides.get(k) ?? []) {
        const q = onSegment(p, a, b);
        if (dist(q) < toSide) [toSide, side] = [dist(q), q];
      }
    }
    return corner ?? side;
  };
}

/** Kraje povrchů (sokl, obklad do výšky): čára se tam nekreslí, ale rozhraní barev má být rovné. */
export function sheetSides(scene: LineScene): Side[] {
  const out: Side[] = [];
  const add = (pos: readonly number[], i: number, j: number) => {
    const s = project(scene.projector, pos, i, j);
    if (s)
      out.push([
        { x: s.ax, y: s.ay },
        { x: s.bx, y: s.by },
      ]);
  };
  for (const b of scene.bodies) {
    if (!b.sheet) continue;
    const { pos, open } = contourEdges({ mesh: b.mesh });
    for (const i of open) add(pos, 3 * i, 3 * nextCorner(i));
  }
  return out;
}
