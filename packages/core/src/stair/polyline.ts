// Pomocné výpočty lomené čáry pro zabíhavé stupně (S4a): délka po čáře, bod v délce, část čáry mezi
// dvěma délkami a průsečíky přímky s čárou (s délkou po čáře v místě průsečíku).
import { add, cross, dist, mul, sub, type Vec2 } from '../geometry/index.ts';

/** Délka lomené čáry. */
export const polyLength = (p: readonly Vec2[]): number =>
  p.slice(1).reduce((a, q, i) => a + dist(p[i] as Vec2, q), 0);

/** Bod v délce s od začátku (mimo čáru prodlouží krajní úsek). */
export function pointAtLength(p: readonly Vec2[], s: number): Vec2 {
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1] as Vec2;
    const b = p[i] as Vec2;
    const l = dist(a, b);
    if (s <= acc + l || i === p.length - 1) return l > 0 ? add(a, mul(sub(b, a), (s - acc) / l)) : a;
    acc += l;
  }
  return p[0] as Vec2;
}

/** Část čáry mezi délkami s0 ≤ s1 (krajní body + vrcholy mezi nimi). */
export function subPolyline(p: readonly Vec2[], s0: number, s1: number): Vec2[] {
  const out: Vec2[] = [pointAtLength(p, s0)];
  let acc = 0;
  for (let i = 1; i < p.length - 1; i++) {
    acc += dist(p[i - 1] as Vec2, p[i] as Vec2);
    if (acc > s0 + 1e-6 && acc < s1 - 1e-6) out.push(p[i] as Vec2);
  }
  out.push(pointAtLength(p, s1));
  return out;
}

export interface LineHit {
  readonly p: Vec2;
  /** Délka po čáře v místě průsečíku. */
  readonly s: number;
  /** Parametr na přímce o + t·d. */
  readonly t: number;
}

/** Průsečíky přímky o + t·d s lomenou čarou (krajní úseky jsou o `ext` mm prodloužené). */
export function lineHits(p: readonly Vec2[], o: Vec2, d: Vec2, ext = 1): LineHit[] {
  const out: LineHit[] = [];
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1] as Vec2;
    const e = sub(p[i] as Vec2, a);
    const l = Math.hypot(e.x, e.y);
    const den = cross(d, e);
    if (Math.abs(den) > 1e-12 && l > 0) {
      const ao = sub(a, o);
      const t = cross(ao, e) / den;
      const u = cross(ao, d) / den;
      const lo = i === 1 ? -ext / l : -1e-9;
      const hi = i === p.length - 1 ? 1 + ext / l : 1 + 1e-9;
      if (u >= lo && u <= hi) out.push({ p: add(o, mul(d, t)), s: acc + u * l, t });
    }
    acc += l;
  }
  return out;
}

/** Nejbližší průsečík s t v mezích (nejmenší |t − near|), nebo null. */
export function nearestHit(hits: readonly LineHit[], near: number, tMin = -Infinity): LineHit | null {
  let best: LineHit | null = null;
  for (const h of hits)
    if (h.t >= tMin && (!best || Math.abs(h.t - near) < Math.abs(best.t - near))) best = h;
  return best;
}

/**
 * Průsečík přímky o + t·d s okrajem: nejbližší (t ≥ −1); okraj otočený v jednom bodě (U bez zrcadla) ji protne
 * dvakrát ve stejné vzdálenosti – pak platí průsečík s délkou po okraji nejblíž `want`.
 */
export function edgeHit(edge: readonly Vec2[], o: Vec2, d: Vec2, want: number): LineHit | null {
  const hits = lineHits(edge, o, d);
  const near = nearestHit(hits, 0, -1);
  if (!near) return null;
  const tied = hits.filter((h) => h.t >= -1 && Math.abs(Math.abs(h.t) - Math.abs(near.t)) < 0.5);
  return tied.reduce((a, h) => (Math.abs(h.s - want) < Math.abs(a.s - want) ? h : a), near);
}

/** Těžiště mnohoúhelníku (plošné; u degenerovaného průměr vrcholů). */
export function polygonCentroid(p: readonly Vec2[]): Vec2 {
  let a = 0;
  let cx = 0;
  let cy = 0;
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length] as Vec2;
    const c = cross(q, r);
    a += c;
    cx += (q.x + r.x) * c;
    cy += (q.y + r.y) * c;
  });
  if (Math.abs(a) < 1e-9)
    return mul(
      p.reduce((s, q) => add(s, q), { x: 0, y: 0 }),
      1 / Math.max(1, p.length),
    );
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

/** Plocha se znaménkem (kladná = proti směru hodin). */
const area2 = (p: readonly Vec2[]): number =>
  p.reduce((a, q, i) => a + cross(q, p[(i + 1) % p.length] as Vec2), 0);

/** Plocha mnohoúhelníku (mm², bez znaménka). */
export const polyArea = (p: readonly Vec2[]): number => Math.abs(area2(p)) / 2;

/** Vrcholy, kde mnohoúhelník není konvexní (vnitřní úhel nad 180°). */
function reflex(p: readonly Vec2[]): number[] {
  const s = Math.sign(area2(p));
  return p.flatMap((q, i) => {
    const a = p[(i + p.length - 1) % p.length] as Vec2;
    const b = p[(i + 1) % p.length] as Vec2;
    return cross(sub(q, a), sub(b, q)) * s < -1e-6 ? [i] : [];
  });
}

/**
 * Rozklad mnohoúhelníku na konvexní části (kosý stupeň u vnitřního rohu lomu je nekonvexní – tělesa řezu
 * a 3D musí být konvexní). Rozdělí se úhlopříčkou z nekonvexního vrcholu, dokud jsou části nekonvexní.
 */
export function convexParts(p: readonly Vec2[], depth = 0): Vec2[][] {
  const r = reflex(p);
  if (!r.length || depth > 6) return [[...p]];
  const i = r[0] as number;
  const n = p.length;
  let best: [Vec2[], Vec2[]] | null = null;
  for (let k = 2; k < n - 1; k++) {
    const j = (i + k) % n;
    const a = Array.from({ length: k + 1 }, (_, m) => p[(i + m) % n] as Vec2);
    const b = Array.from({ length: n - k + 1 }, (_, m) => p[(j + m) % n] as Vec2);
    if (Math.sign(area2(a)) !== Math.sign(area2(p)) || Math.sign(area2(b)) !== Math.sign(area2(p))) continue;
    const score = reflex(a).length + reflex(b).length;
    if (!best || score < reflex(best[0]).length + reflex(best[1]).length) best = [a, b];
  }
  if (!best) return [[...p]];
  return [...convexParts(best[0], depth + 1), ...convexParts(best[1], depth + 1)];
}
