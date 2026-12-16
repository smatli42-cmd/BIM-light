// Rovinná dráha z úseček a oblouků (body + vyboulení tan(úhel/4), kladné = proti směru hodin; jako křivka
// Editoru 2D a dráha lišty A3b). Obecné měření pro rozmístění po dráze (lamely A3d, později obklad stěny):
// délka, bod a tečna ve vzdálenosti od začátku, odsazená dráha (vlevo od směru) a úseky s poloměrem.
import { add, dist, leftNormal, mul, norm, sub, type Vec2 } from './vec.ts';

export interface BulgePath {
  readonly points: readonly Vec2[];
  /** Vyboulení úseku i (z bodu i do i+1, u uzavřené i z posledního do prvního); 0 = úsečka. */
  readonly bulges: readonly number[];
  readonly closed: boolean;
}

/** Úsek dráhy: úsečka, nebo oblouk se středem, poloměrem a středovým úhlem (se znaménkem). */
export interface PathSeg {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly k: number;
  readonly length: number;
  /** Oblouk: střed, poloměr, středový úhel (kladný = proti směru hodin); úsečka null. */
  readonly arc: { readonly center: Vec2; readonly radius: number; readonly sweep: number } | null;
}

const ARC_EPS = 1e-9;

export function segOf(a: Vec2, b: Vec2, k: number): PathSeg {
  const chord = dist(a, b);
  if (Math.abs(k) < ARC_EPS || chord < ARC_EPS) return { a, b, k: 0, length: chord, arc: null };
  const sweep = 4 * Math.atan(k);
  const radius = chord / (2 * Math.abs(Math.sin(sweep / 2)));
  const d = norm(sub(b, a));
  const h = (chord * (1 - k * k)) / (4 * k);
  const center = add(mul(add(a, b), 0.5), mul(leftNormal(d), h));
  return { a, b, k, length: radius * Math.abs(sweep), arc: { center, radius, sweep } };
}

/** Úseky dráhy (u uzavřené i poslední → první). */
export function pathSegs(p: BulgePath): PathSeg[] {
  const n = p.closed ? p.points.length : p.points.length - 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) =>
    segOf(p.points[i] as Vec2, p.points[(i + 1) % p.points.length] as Vec2, p.bulges[i] ?? 0),
  );
}

export const pathTotal = (p: BulgePath): number => pathSegs(p).reduce((s, x) => s + x.length, 0);

/** Bod a jednotková tečna úseku v poměru t (0..1). */
export function segPoint(s: PathSeg, t: number): { p: Vec2; t: Vec2 } {
  if (!s.arc) {
    const d = norm(sub(s.b, s.a));
    return { p: add(s.a, mul(sub(s.b, s.a), t)), t: d };
  }
  const { center, radius, sweep } = s.arc;
  const a0 = Math.atan2(s.a.y - center.y, s.a.x - center.x) + sweep * t;
  const r = { x: Math.cos(a0), y: Math.sin(a0) };
  const tan = sweep > 0 ? leftNormal(r) : mul(leftNormal(r), -1);
  return { p: add(center, mul(r, radius)), t: tan };
}

/** Bod, tečna a úsek ve vzdálenosti s od začátku dráhy (sevřeno do délky). */
export function pointAtLength(p: BulgePath, s: number): { p: Vec2; t: Vec2; seg: number } {
  const segs = pathSegs(p);
  let rest = Math.max(0, s);
  for (let i = 0; i < segs.length; i++) {
    const x = segs[i] as PathSeg;
    if (rest <= x.length || i === segs.length - 1) {
      const r = segPoint(x, x.length > 0 ? Math.min(1, rest / x.length) : 0);
      return { ...r, seg: i };
    }
    rest -= x.length;
  }
  return { p: p.points[0] ?? { x: 0, y: 0 }, t: { x: 1, y: 0 }, seg: 0 };
}

/** Tečna úseku na začátku (0) nebo konci (1). */
const tanAt = (s: PathSeg, at: 0 | 1) => segPoint(s, at).t;

/** Průsečík přímek p + u·d a q + v·e; null = rovnoběžné. */
function cross2(p: Vec2, d: Vec2, q: Vec2, e: Vec2): Vec2 | null {
  const den = d.x * e.y - d.y * e.x;
  if (Math.abs(den) < 1e-12) return null;
  const u = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den;
  return add(p, mul(d, u));
}

/**
 * Dráha odsazená o d vlevo od směru (záporné d = vpravo). Oblouk si nechá středový úhel (poloměr ∓ d),
 * v tečném napojení se body jen posunou po normále, v ostrém lomu se úsečky protnou (jako Odsadit v CAD).
 */
export function offsetBulgePath(p: BulgePath, d: number): BulgePath {
  const segs = pathSegs(p);
  if (!segs.length || Math.abs(d) < 1e-12) return p;
  const moved = segs.map((s) => {
    const a = add(s.a, mul(leftNormal(tanAt(s, 0)), d));
    const b = add(s.b, mul(leftNormal(tanAt(s, 1)), d));
    return { a, b, k: s.k, ta: tanAt(s, 0), tb: tanAt(s, 1) };
  });
  const n = segs.length;
  const joint = (i: number): Vec2 => {
    // Bod i = konec úseku i − 1 a začátek úseku i.
    const before = moved[(i - 1 + n) % n] as (typeof moved)[0];
    const after = moved[i % n] as (typeof moved)[0];
    if (!p.closed && i === 0) return after.a;
    if (!p.closed && i === n) return before.b;
    if (dist(before.b, after.a) < 1e-6) return after.a;
    const hit =
      !segs[(i - 1 + n) % n]?.arc && !segs[i % n]?.arc
        ? cross2(before.b, before.tb, after.a, after.ta)
        : null;
    return hit ?? mul(add(before.b, after.a), 0.5);
  };
  const count = p.closed ? n : n + 1;
  return {
    points: Array.from({ length: count }, (_, i) => joint(i)),
    bulges: p.bulges.slice(0, p.closed ? n : n),
    closed: p.closed,
  };
}

/** Body dráhy s oblouky rozloženými na tětivy po nejvýš `stepDeg` (pro kresbu a tělesa). */
export function pathPolyline(p: BulgePath, stepDeg = 3): Vec2[] {
  const segs = pathSegs(p);
  const out: Vec2[] = segs.length ? [segs[0]?.a as Vec2] : [];
  for (const s of segs) {
    const n = s.arc ? Math.max(2, Math.ceil((Math.abs(s.arc.sweep) * 180) / Math.PI / stepDeg)) : 1;
    for (let j = 1; j <= n; j++) out.push(j === n ? s.b : segPoint(s, j / n).p);
  }
  if (p.closed) out.pop();
  return out;
}

/** Úsek dráhy mezi délkami s0 a s1 (od začátku) jako samostatná dráha (oblouky zkrácené). */
export function bulgeSubPath(p: BulgePath, s0: number, s1: number): BulgePath {
  const segs = pathSegs(p);
  const points: Vec2[] = [];
  const bulges: number[] = [];
  let at = 0;
  for (const s of segs) {
    const [a, b] = [Math.max(s0, at), Math.min(s1, at + s.length)];
    if (b - a > 1e-6) {
      const t0 = (a - at) / s.length;
      const t1 = (b - at) / s.length;
      if (!points.length) points.push(segPoint(s, t0).p);
      points.push(segPoint(s, t1).p);
      bulges.push(s.arc ? Math.tan((s.arc.sweep * (t1 - t0)) / 4) : 0);
    }
    at += s.length;
  }
  return { points, bulges: [...bulges, 0], closed: false };
}
