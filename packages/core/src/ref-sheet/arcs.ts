// Oblouky z dat zdroje (navrh-pdf-podklad 1.5, 4.3 krok 3): PDF oblouk nezná – tiskárna ho zapíše jako
// kubickou Bézierovu křivku nebo řadu krátkých úseček. Střed leží na normálách v koncových bodech, poloměr
// je vzdálenost ke koncům a shoda se ověří v bodech křivky.
import { cross, dist, sub, type Vec2 } from '../geometry/vec.ts';
import type { RawSeg } from './types.ts';

export interface ArcFit {
  readonly c: Vec2;
  readonly r: number;
  /** Středový úhel v radiánech, kladný proti směru hodin. */
  readonly sweep: number;
}

/** Bod Bézierovy křivky v parametru t. */
export function bezierAt(s: RawSeg, t: number): Vec2 {
  const c1 = s.c1 ?? s.a;
  const c2 = s.c2 ?? s.b;
  const u = 1 - t;
  const k0 = u * u * u;
  const k1 = 3 * u * u * t;
  const k2 = 3 * u * t * t;
  const k3 = t * t * t;
  return {
    x: k0 * s.a.x + k1 * c1.x + k2 * c2.x + k3 * s.b.x,
    y: k0 * s.a.y + k1 * c1.y + k2 * c2.y + k3 * s.b.y,
  };
}

/** Kružnice třemi body; null pro body na přímce. */
export function circleThrough(a: Vec2, m: Vec2, b: Vec2): { c: Vec2; r: number } | null {
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const m2 = m.x * m.x + m.y * m.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c = {
    x: (a2 * (m.y - b.y) + m2 * (b.y - a.y) + b2 * (a.y - m.y)) / d,
    y: (a2 * (b.x - m.x) + m2 * (a.x - b.x) + b2 * (m.x - a.x)) / d,
  };
  return { c, r: dist(c, a) };
}

/** Středový úhel oblouku z a do b přes bod m (radiány, kladný proti směru hodin). */
export function sweepThrough(c: Vec2, a: Vec2, m: Vec2, b: Vec2): number {
  const ang = (p: Vec2) => Math.atan2(p.y - c.y, p.x - c.x);
  const norm = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccw = norm(ang(b) - ang(a));
  const viaM = norm(ang(m) - ang(a));
  return viaM <= ccw ? ccw : ccw - 2 * Math.PI;
}

/** Je Bézierova křivka přímka (řídicí body na úsečce)? */
export function bezierIsLine(s: RawSeg, tol: number): boolean {
  const ab = sub(s.b, s.a);
  const l = Math.hypot(ab.x, ab.y);
  if (l < tol) return false;
  const off = (p: Vec2) => Math.abs(cross(ab, sub(p, s.a))) / l;
  return off(s.c1 ?? s.a) <= tol && off(s.c2 ?? s.b) <= tol;
}

/** Oblouk, který Bézierovu křivku nahradí v toleranci; null = není oblouk. */
export function bezierToArc(s: RawSeg, tol: number): ArcFit | null {
  if (!s.c1 || !s.c2 || dist(s.a, s.b) < tol) return null;
  const fit = circleThrough(s.a, bezierAt(s, 0.5), s.b);
  if (!fit || fit.r > 1e5) return null;
  for (const t of [0.15, 0.3, 0.7, 0.85])
    if (Math.abs(dist(bezierAt(s, t), fit.c) - fit.r) > tol) return null;
  // Tečny v koncích musí být kolmé k poloměru (jinak „esíčko“ se stejnými body).
  const tangentOk = (p: Vec2, q: Vec2) => {
    const t = sub(q, p);
    const rr = sub(p, fit.c);
    const tl = Math.hypot(t.x, t.y);
    return tl < 1e-9 || Math.abs(t.x * rr.x + t.y * rr.y) / (tl * fit.r) < 0.02;
  };
  if (!tangentOk(s.a, s.c1) || !tangentOk(s.b, s.c2)) return null;
  return { ...fit, sweep: sweepThrough(fit.c, s.a, bezierAt(s, 0.5), s.b) };
}

/** Vyboulení úseku (BulgePath) ze středového úhlu v radiánech. */
export const bulgeOf = (sweep: number): number => Math.tan(sweep / 4);

/** Úsek řady (lomené čáry) mezi body i, i+1 s vyboulením. */
interface Run {
  readonly from: number;
  readonly to: number;
  readonly fit: ArcFit;
}

/** Najde nejdelší řadu krátkých úseček od bodu i, jejíž vrcholy leží na jedné kružnici. */
function runFrom(pts: readonly Vec2[], bulges: readonly number[], i: number, tol: number): Run | null {
  const MIN_SEGS = 4;
  let best: Run | null = null;
  // Už nalezený oblouk uvnitř řady se nepohltí (kontrola PM1).
  if (bulges.slice(i, i + MIN_SEGS).some((k) => k !== 0)) return null;
  for (let j = i + MIN_SEGS; j < pts.length; j++) {
    if (bulges[j - 1] !== 0) break;
    const a = pts[i] as Vec2;
    const b = pts[j] as Vec2;
    const fit = circleThrough(a, pts[Math.floor((i + j) / 2)] as Vec2, b);
    if (!fit) break;
    const step = dist(pts[j - 1] as Vec2, b);
    // Krátké úsečky: tětiva nejvýš 20° oblouku, všechny vrcholy na kružnici.
    if (step > fit.r * 0.35) break;
    let ok = true;
    for (let k = i; k <= j && ok; k++) ok = Math.abs(dist(pts[k] as Vec2, fit.c) - fit.r) <= tol;
    if (!ok) break;
    const sweep = sweepThrough(fit.c, a, pts[i + 1] as Vec2, b);
    if (Math.abs(sweep) > Math.PI * 1.9) break;
    best = { from: i, to: j, fit: { ...fit, sweep } };
  }
  return best;
}

/** Řady krátkých úseček otevřené lomené čáry nahradí oblouky; vrací nové body, vyboulení a počet oblouků. */
export function arcsFromRuns(
  pts: readonly Vec2[],
  bulges: readonly number[],
  tol: number,
): { points: Vec2[]; bulges: number[]; count: number } {
  const points: Vec2[] = [pts[0] as Vec2];
  const out: number[] = [];
  let count = 0;
  let i = 0;
  while (i < pts.length - 1) {
    const run = bulges[i] === 0 ? runFrom(pts, bulges, i, tol) : null;
    if (run) {
      points.push(pts[run.to] as Vec2);
      out.push(bulgeOf(run.fit.sweep));
      count++;
      i = run.to;
    } else {
      points.push(pts[i + 1] as Vec2);
      out.push(bulges[i] ?? 0);
      i++;
    }
  }
  return { points, bulges: out, count };
}
