// Úchopy ramene po oblouku (etapa K4a; U6 bod 4 – hranice hotového schodiště jdou upravovat): konec ramene
// (střed poslední hrany) mění středový úhel – začátek stojí (základ 25), vnitřní a vnější okraj (bod v polovině
// oblouku) mění poloměr okraje. Střed oblouku a první hrana zůstávají na místě; kostra se přepočítá sama.
import { add, angleOf, dist, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { ARC_MAX_SWEEP, ARC_MIN_INNER, arcPolyline, innerSide, type StairFlightArc } from './arc-zone.ts';
import { arcZone, type StairFlightZone } from './footprint.ts';

export type ArcGripKind = 'arc-end' | 'arc-inner' | 'arc-outer';

type ArcFlight = StairFlightZone & { arc: StairFlightArc };

/** Nejmenší šířka ramene po oblouku při tažení okraje (mm). */
const MIN_WIDTH = 100;

const midOf = (z: ArcFlight, p: Vec2) => {
  const pts = arcPolyline(z.arc.center, p, z.arc.sweep / 2);
  return pts[pts.length - 1] as Vec2;
};

/** Body úchopů ramene po oblouku. */
export function arcGrips(z: ArcFlight): { kind: ArcGripKind; point: Vec2 }[] {
  const inner = innerSide(z.arc) === 'left' ? z.left : z.right;
  const outer = innerSide(z.arc) === 'left' ? z.right : z.left;
  return [
    { kind: 'arc-end', point: mid(z.left[1] as Vec2, z.right[1] as Vec2) },
    { kind: 'arc-inner', point: midOf(z, inner[0] as Vec2) },
    { kind: 'arc-outer', point: midOf(z, outer[0] as Vec2) },
  ];
}

/**
 * Úhel od paprsku a k paprsku b ve směru otáčení (°): z možností d + k·360 ta nejbližší dosavadnímu úhlu `cur`
 * – tažení přes počátek ramene tak úhel nepřeklopí z ~1° na 360° (a naopak), jen se zastaví na mezi.
 */
export function sweepTo(c: Vec2, a: Vec2, b: Vec2, sign: number, cur: number): number {
  let d = (((angleOf(sub(b, c)) - angleOf(sub(a, c))) * 180) / Math.PI) * sign;
  while (d - cur > 180) d -= 360;
  while (cur - d > 180) d += 360;
  return d;
}

/** Rameno po oblouku po tažení úchopu do bodu `to`. */
export function dragArcGrip(z: ArcFlight, kind: ArcGripKind, to: Vec2): StairFlightZone {
  const c = z.arc.center;
  const [l0, r0] = [z.left[0] as Vec2, z.right[0] as Vec2];
  const leftInner = innerSide(z.arc) === 'left';
  if (kind === 'arc-end') {
    const sign = Math.sign(z.arc.sweep);
    const cur = Math.abs(z.arc.sweep);
    const sweep = Math.min(ARC_MAX_SWEEP, Math.max(1, sweepTo(c, mid(l0, r0), to, sign, cur)));
    return arcZone({ center: c, sweep: (sign * Math.round(sweep * 100)) / 100 }, l0, r0, z.risers);
  }
  const [pi, po] = leftInner ? [l0, r0] : [r0, l0];
  const [ri, ro] = [dist(pi, c), dist(po, c)];
  const r = Math.round(dist(to, c));
  // Užší rameno než MIN_WIDTH nevznikne: úzký okraj u malého poloměru úchop nechá beze změny.
  if (kind === 'arc-inner' && ro - MIN_WIDTH < ARC_MIN_INNER) return z;
  return kind === 'arc-inner'
    ? resizeArc(z, { inner: Math.max(ARC_MIN_INNER, Math.min(ro - MIN_WIDTH, r)) })
    : resizeArc(z, { outer: Math.max(ri + MIN_WIDTH, r) });
}

/** Rameno po oblouku s novým úhlem (°, bez znaménka) a poloměry; co chybí, zůstane. Střed a začátek stojí. */
export function resizeArc(
  z: ArcFlight,
  p: { sweep?: number | undefined; inner?: number | undefined; outer?: number | undefined },
): StairFlightZone {
  const c = z.arc.center;
  const leftInner = innerSide(z.arc) === 'left';
  const [pi, po] = leftInner
    ? [z.left[0] as Vec2, z.right[0] as Vec2]
    : [z.right[0] as Vec2, z.left[0] as Vec2];
  const u = norm(sub(po, c));
  const ri = p.inner ?? dist(pi, c);
  const ro = p.outer ?? dist(po, c);
  const sweep = p.sweep === undefined ? z.arc.sweep : Math.sign(z.arc.sweep) * Math.abs(p.sweep);
  const [a, b] = [add(c, mul(u, ri)), add(c, mul(u, ro))];
  const arc = { center: c, sweep };
  return leftInner ? arcZone(arc, a, b, z.risers) : arcZone(arc, b, a, z.risers);
}
