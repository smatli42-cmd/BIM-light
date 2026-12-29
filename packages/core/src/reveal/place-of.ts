// Opačný převod k planPoint (window/place.ts): bod půdorysu → místo v otvoru (x v pohledu ze strany otvírání,
// y = hloubka od vnějšího líce). Platí i v obloukové stěně s radiálním a rovnoběžným ostěním.
import { arcData, dot, sub, type Vec2 } from '../geometry/index.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { jambModeOf } from '../opening/jamb-map.ts';
import type { FillPlace } from '../window/place.ts';

/** Délka po stěně, kde ostění rovnoběžné s osou otvoru protne referenční oblouk. */
function parallelStation(p: FillPlace, q: Vec2): number {
  const path = p.wall.path;
  if (path.kind !== 'arc') return lengthAt(path, q);
  const n = stationAt(path, p.opening.offset + p.opening.width / 2).normal;
  const { center, radius } = arcData(path);
  const d = sub(q, center);
  const b = dot(d, n);
  const disc = b * b - (dot(d, d) - radius * radius);
  if (disc < 0) return lengthAt(path, q);
  const [t1, t2] = [-b + Math.sqrt(disc), -b - Math.sqrt(disc)];
  const t = Math.abs(t1) < Math.abs(t2) ? t1 : t2;
  return lengthAt(path, { x: q.x + n.x * t, y: q.y + n.y * t });
}

export function placeOf(p: FillPlace, q: Vec2): Vec2 {
  const path = p.wall.path;
  const s = lengthAt(path, q);
  const st = stationAt(path, s);
  const off = dot(sub(q, st.point), st.normal);
  const curved = path.kind === 'arc' && Math.abs(path.bulge) > 1e-9;
  const along = curved && jambModeOf(p.opening) === 'parallel' ? parallelStation(p, q) : s;
  return { x: p.xAlongS ? along - p.s0 : p.s1 - along, y: (off - p.vExt) * p.inward };
}

/** Rezerva kolem otvoru (mm): omítka, zateplení a přesah pásů stěny. */
const AROUND = 500;

/**
 * Rychlé vyřazení bodů, které k otvoru nepatří (hrany dlouhé stěny se zkouší po centimetru proti každému otvoru).
 * V obloukové stěně se kruh nepočítá – pustí vše dál k přesné zkoušce.
 */
export function aroundOpening(p: FillPlace): (x: number, y: number) => boolean {
  const { path } = p.wall;
  if (path.kind === 'arc') return () => true;
  const { point, normal } = stationAt(path, (p.s0 + p.s1) / 2);
  const depth = p.vExt + (p.inward * p.thickness) / 2;
  const [x0, y0] = [point.x + normal.x * depth, point.y + normal.y * depth];
  const r2 = (Math.hypot(p.width, p.thickness) / 2 + p.overExt + p.overInt + AROUND) ** 2;
  return (x, y) => (x - x0) ** 2 + (y - y0) ** 2 <= r2;
}
