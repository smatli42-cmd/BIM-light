// Uzavřené smyčky v rovině kresby → plochy s otvory: smyčka proti směru hodin je obrys, po směru otvor
// nejmenšího obrysu, který ji obsahuje. Body v přímce se vynechají, ať je z rovné hrany jedna čára.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { pointInRing } from '../profile/contour.ts';
import { signedArea } from '../slab/geometry.ts';
import { at } from './types.ts';

/** Menší plocha (mm²) je jen zaokrouhlení. */
const MIN_AREA = 1;
/** Odchylka bodu od přímky sousedů (mm). */
const STRAIGHT = 0.006;

/** Leží b na úsečce a–c (rovně dál, ne zpět)? */
function straight(a: Vec2, b: Vec2, c: Vec2): boolean {
  const [dx, dy] = [c.x - a.x, c.y - a.y];
  const l = Math.hypot(dx, dy);
  if (l < STRAIGHT) return Math.hypot(b.x - a.x, b.y - a.y) < STRAIGHT;
  const ahead = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) >= 0;
  return ahead && Math.abs((b.x - a.x) * dy - (b.y - a.y) * dx) / l <= STRAIGHT;
}

/** Smyčka bez opakovaných bodů a bodů v přímce (proti poslednímu ponechanému – oblouk se nenarovná). */
export function withoutStraight(loop: readonly Vec2[]): Vec2[] {
  const r = loop.filter((p, i) => {
    const q = at(loop, (i + loop.length - 1) % loop.length);
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
  const out: Vec2[] = [];
  r.forEach((p, i) => {
    const prev = out.at(-1) ?? at(r, (i + r.length - 1) % r.length);
    if (!straight(prev, p, at(r, (i + 1) % r.length))) out.push(p);
  });
  return out;
}

/** Bod uvnitř smyčky: střed její nejdelší hrany posunutý o kousek dovnitř. */
function innerPoint(r: readonly Vec2[]): Vec2 {
  let best = 0;
  let k = 0;
  r.forEach((p, i) => {
    const q = at(r, (i + 1) % r.length);
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l > best) [best, k] = [l, i];
  });
  const [p, q] = [at(r, k), at(r, (k + 1) % r.length)];
  const s = (signedArea(r) > 0 ? 0.02 : -0.02) / (best || 1);
  return { x: (p.x + q.x) / 2 - (q.y - p.y) * s, y: (p.y + q.y) / 2 + (q.x - p.x) * s };
}

export function loopsToPolygons(loops: readonly (readonly Vec2[])[]): PlanePolygon[] {
  const all = loops
    .map((l) => ({ ring: withoutStraight(l), area: 0 }))
    .map((l) => ({ ...l, area: signedArea(l.ring) }))
    .filter((l) => l.ring.length >= 3 && Math.abs(l.area) > MIN_AREA);
  const outer = all.filter((l) => l.area > 0).sort((a, b) => a.area - b.area);
  const holes = outer.map((): Vec2[][] => []);
  for (const h of all.filter((l) => l.area < 0)) {
    const p = innerPoint(h.ring);
    const k = outer.findIndex((o) => o.area > -h.area && pointInRing(p, o.ring));
    holes[k]?.push(h.ring);
  }
  return outer.map((o, i) => ({ outer: o.ring, holes: at(holes, i) }));
}
