// Výřez ve střeše v půdorysu: otvor vikýře v líci fasády sahá i před okap, kreslí se z něj ale jen to, co leží ve
// střeše. Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import { cross, nearestOnPath, sub, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';

/** Hrana výřezu takhle blízko okraje střechy leží na něm (mm). */
const ON_EDGE = 1;

const at = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

const sides = (ring: readonly Vec2[]) =>
  ring.map((start, i) => ({ kind: 'line' as const, start, end: ring[(i + 1) % ring.length] as Vec2 }));

/** Části úsečky a→b, které leží v některé ploše střechy nebo na jejím okraji; celá uvnitř zůstane vcelku. */
export function insideRoof(a: Vec3, b: Vec3, planes: readonly (readonly Vec2[])[]): [Vec3, Vec3][] {
  const d = sub(b, a);
  const edges = planes.flatMap(sides);
  const ts = edges.flatMap(({ start, end }) => {
    const e = sub(end, start);
    const den = cross(d, e);
    if (Math.abs(den) < 1e-9) return [];
    const [t, u] = [cross(sub(start, a), e) / den, cross(sub(start, a), d) / den];
    return t > 0 && t < 1 && u >= 0 && u <= 1 ? [t] : [];
  });
  const stops = [0, ...ts.sort((x, y) => x - y), 1];
  const inside = (q: Vec2) =>
    planes.some((p) => pointInPolygon(q, p)) || edges.some((e) => nearestOnPath(e, q).distance <= ON_EDGE);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [t0, t1] = [stops[i] as number, stops[i + 1] as number];
    if (t1 - t0 < 1e-9 || !inside(at(a, b, (t0 + t1) / 2))) continue;
    const last = out.at(-1);
    if (last && t0 - last[1] < 1e-9) last[1] = t1;
    else out.push([t0, t1]);
  }
  return out.map(([t0, t1]) => [t0 === 0 ? a : at(a, b, t0), t1 === 1 ? b : at(a, b, t1)]);
}
