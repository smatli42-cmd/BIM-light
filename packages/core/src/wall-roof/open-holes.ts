// Dělení ploch v půdorysu přímkou: část nad úrovní roviny a plocha s dírou rozdělená na kusy bez děr (hranol ani líc
// střechy díru neumí).
import { clipRect, unionNear, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ZPlane } from './underside.ts';

const BIG = 1e7;

/** Polorovina {q : zAt(p, q) ≥ level} jako velký čtyřúhelník; null = celá rovina / nic. */
function halfPlane(p: ZPlane, level: number): Vec2[] | 'all' | 'none' {
  const g = Math.hypot(p.a, p.b);
  if (g < 1e-12) return p.c >= level ? 'all' : 'none';
  const n = { x: p.a / g, y: p.b / g };
  const t = { x: -n.y, y: n.x };
  const k = (level - p.c) / g;
  const o = { x: n.x * k, y: n.y * k };
  const at = (s: number, r: number) => ({ x: o.x + t.x * s + n.x * r, y: o.y + t.y * s + n.y * r });
  return [at(-BIG, 0), at(BIG, 0), at(BIG, BIG), at(-BIG, BIG)];
}

/** Část ploch, kde je rovina nad / pod úrovní. */
export function aboveLevel(polys: readonly PlanePolygon[], p: ZPlane, level: number): PlanePolygon[] {
  const h = halfPlane(p, level);
  if (h === 'all') return [...polys];
  if (h === 'none') return [];
  return clipRect(polys, h);
}

/**
 * Díra v půdorysu (trám uprostřed tloušťky stěny) se otevře: plocha se rozdělí přímkou středem díry po její
 * delší straně, protože hranol díru neumí.
 */
function split(p: PlanePolygon): PlanePolygon[] {
  const hole = p.holes[0];
  if (!hole) return [p];
  let [len, dir] = [0, { x: 1, y: 0 }];
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > len) [len, dir] = [l, { x: (b.x - a.x) / l, y: (b.y - a.y) / l }];
  });
  const n = hole.length;
  const mid = { x: hole.reduce((s, q) => s + q.x / n, 0), y: hole.reduce((s, q) => s + q.y / n, 0) };
  const side: ZPlane = { a: -dir.y, b: dir.x, c: dir.y * mid.x - dir.x * mid.y };
  const back: ZPlane = { a: -side.a, b: -side.b, c: -side.c };
  return [side, back].flatMap((h) => aboveLevel([p], h, 0)).flatMap(split);
}

/** Plocha s dírami rozdělená na kusy bez děr. Díry se společnou hranou se napřed spojí, knihovna je neumí rozříznout. */
export const openHoles = (p: PlanePolygon): PlanePolygon[] =>
  split(p.holes.length > 1 ? { outer: p.outer, holes: unionNear(p.holes).map((h) => h.outer) } : p);
