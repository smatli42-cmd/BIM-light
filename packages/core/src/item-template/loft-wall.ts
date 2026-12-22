// Stěna přechodu (navrh-3d-tvary 5.1, T3): obrysy se stejným počtem bodů → řada prstenců. Rovná stěna jde přímo
// z obrysu na obrys, hladká (`smooth`) křivkou, která nepřekmitne (monotónní kubika podle délky stěny) a láme se
// jen u obrysu s vyznačenou hranou. Zaoblení okraje = oblouk mezi stěnou a rovinou okraje bod po bodu.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { insetRing } from '../mesh/index.ts';
import { selfCrossAt } from '../profile/contour.ts';
import type { EdgeMark } from './custom-types.ts';

/** Prstenec v rovině: výška podél osy a body (u, v). */
export interface Row {
  readonly w: number;
  readonly pts: readonly Vec2[];
  /** Vyznačená hrana obrysu. */
  readonly edge?: EdgeMark;
  /** Zaoblení zlomu stěny u tohoto obrysu a cesta v šabloně (STAV-tvary-3d Z). */
  readonly fillet?: { readonly r: number; readonly path: string };
  /** Začátek zaoblení: stěna tu přechází plynule do oblouku. */
  readonly smooth?: boolean;
}
/** Bod v soustavě tvaru: u, v kolmo k ose, w podél osy. */
export type Uvw = Vec3;

/** Odchylka hladké stěny od lomené (mm) a nejvýš pásů mezi dvěma obrysy. */
const SMOOTH_TOL = 0.3;
const SMOOTH_MAX = 8;
/** Zlom mezi dílky zaoblení (rad) – pod mezí hladkého stínování. */
const FILLET_STEP = Math.PI / 9;

const p2 = (r: Row, i: number): Vec2 => r.pts[i] as Vec2;
const row = (rows: readonly Row[], k: number): Row => rows[k] as Row;

/** Prstenec stěny ve výšce w (mezi obrysy přímo). */
export function rowAt(rows: readonly Row[], w: number): Row {
  const dir = Math.sign((rows.at(-1) as Row).w - row(rows, 0).w) || 1;
  let k = rows.findIndex((r) => (r.w - w) * dir >= -1e-9);
  if (k < 0) k = rows.length - 1;
  const b = row(rows, k);
  const a = rows[k - 1];
  if (!a || Math.abs(b.w - w) < 1e-9) return { w, pts: b.pts, ...(b.edge !== undefined && { edge: b.edge }) };
  const t = (w - a.w) / (b.w - a.w);
  return {
    w,
    pts: b.pts.map((q, i) => ({
      x: p2(a, i).x + (q.x - p2(a, i).x) * t,
      y: p2(a, i).y + (q.y - p2(a, i).y) * t,
    })),
  };
}

/** Směrnice monotónní kubiky (Fritsch–Carlson) v uzlech t s hodnotami y. */
function slopes(t: readonly number[], y: readonly number[]): number[] {
  const n = t.length;
  const h = t.slice(1).map((v, i) => v - (t[i] as number));
  const d = h.map((v, i) => ((y[i + 1] as number) - (y[i] as number)) / v);
  const get = (a: readonly number[], i: number) => a[i] as number;
  const end = (h0: number, h1: number, d0: number, d1: number) => {
    const m = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (m * d0 <= 0) return 0;
    return d0 * d1 <= 0 && Math.abs(m) > 3 * Math.abs(d0) ? 3 * d0 : m;
  };
  return t.map((_, i) => {
    if (n === 2) return get(d, 0);
    if (i === 0) return end(get(h, 0), get(h, 1), get(d, 0), get(d, 1));
    if (i === n - 1) return end(get(h, n - 2), get(h, n - 3), get(d, n - 2), get(d, n - 3));
    const [a, b] = [get(d, i - 1), get(d, i)];
    if (a * b <= 0) return 0;
    const [w1, w2] = [2 * get(h, i) + get(h, i - 1), get(h, i) + 2 * get(h, i - 1)];
    return (w1 + w2) / (w1 / a + w2 / b);
  });
}

/** Hladký úsek mezi zlomy: vložené prstence mezi obrysy. */
function smoothSpan(span: readonly Row[]): Row[] {
  if (span.length < 3) return [...span];
  const n = row(span, 0).pts.length;
  const t = [0];
  for (let k = 1; k < span.length; k++) {
    const [a, b] = [row(span, k - 1), row(span, k)];
    const sum = b.pts.reduce((s, q, i) => s + Math.hypot(q.x - p2(a, i).x, q.y - p2(a, i).y, b.w - a.w), 0);
    t.push((t[k - 1] as number) + sum / n);
  }
  const curve = (get: (r: Row) => number) => {
    const y = span.map(get);
    const m = slopes(t, y);
    return (k: number, s: number) => {
      const h = (t[k + 1] as number) - (t[k] as number);
      const [s2, s3] = [s * s, s * s * s];
      return (
        (2 * s3 - 3 * s2 + 1) * (y[k] as number) +
        (s3 - 2 * s2 + s) * h * (m[k] as number) +
        (3 * s2 - 2 * s3) * (y[k + 1] as number) +
        (s3 - s2) * h * (m[k + 1] as number)
      );
    };
  };
  const cw = curve((r) => r.w);
  const cs = row(span, 0).pts.map((_, i) => [curve((r) => p2(r, i).x), curve((r) => p2(r, i).y)] as const);
  const at = (k: number, s: number): Row => ({
    w: cw(k, s),
    pts: cs.map(([x, y]) => ({ x: x(k, s), y: y(k, s) })),
  });
  return span.flatMap((a, k) => {
    const b = span[k + 1];
    if (!b) return [a];
    const mid = at(k, 0.5);
    const off = Math.max(
      ...mid.pts.map((q, i) =>
        Math.hypot(
          q.x - (p2(a, i).x + p2(b, i).x) / 2,
          q.y - (p2(a, i).y + p2(b, i).y) / 2,
          mid.w - (a.w + b.w) / 2,
        ),
      ),
    );
    const steps = Math.min(SMOOTH_MAX, Math.max(1, Math.ceil(Math.sqrt(off / SMOOTH_TOL))));
    return [a, ...Array.from({ length: steps - 1 }, (_, j) => at(k, (j + 1) / steps))];
  });
}

/** Prstence stěny mezi obrysy (hladké úseky končí u obrysu s hranou). */
export function wallRows(sections: readonly Row[], smooth: boolean): Row[] {
  if (!smooth) return [...sections];
  const out: Row[] = [];
  let from = 0;
  for (let k = 1; k < sections.length; k++) {
    if (k < sections.length - 1 && !row(sections, k).edge) continue;
    out.push(...smoothSpan(sections.slice(from, k + 1)).slice(out.length ? 1 : 0));
    from = k;
  }
  return out;
}

/** Největší zlom stěny s rovinou konce (rad). */
function endTurn(from: Row, end: Row, flat: readonly Vec2[]): number {
  const h = Math.abs(end.w - from.w);
  return end.pts.reduce((m, c, i) => {
    const [a, b] = [p2(from, i), flat[i] as Vec2];
    const [ux, uy, vx, vy] = [c.x - a.x, c.y - a.y, b.x - c.x, b.y - c.y];
    const l = Math.hypot(ux, uy, h) * Math.hypot(vx, vy);
    return l > 1e-9 ? Math.max(m, Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / l)))) : m;
  }, 0);
}

/** Dílky oblouku: odchylka tětivy do 0,3 mm a zlom dílků pod mezí hladkého stínování (malý poloměr není vidět). */
export const filletSteps = (r: number, turn: number) => {
  const chord = Math.ceil(turn / 2 / Math.acos(Math.max(0, 1 - 0.3 / Math.max(r, 0.3))));
  return Math.min(9, Math.max(3, chord, r < 3 ? 0 : Math.ceil(turn / FILLET_STEP)));
};

const lift = (q: Vec2, w: number): Uvw => ({ x: q.x, y: q.y, z: w });
const sub = (a: Uvw, b: Uvw): Uvw => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

/** Bod oblouku (kuželosečky) A → B s tečnami k rohu C; `cosine` = kosinus zlomu, když tečny neleží kolmo na hranu. */
export function arcPoint(a: Uvw, c: Uvw, b: Uvw, t: number, cosine?: number): Uvw {
  const [u, v] = [sub(c, a), sub(b, c)];
  const l = Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z);
  const cos = cosine ?? (l > 1e-12 ? (u.x * v.x + u.y * v.y + u.z * v.z) / l : 1);
  const g = Math.sqrt(Math.max(0, (1 + cos) / 2));
  const [ka, kc, kb] = [(1 - t) ** 2, 2 * t * (1 - t) * g, t * t];
  const s = ka + kc + kb;
  const mix = (k: 'x' | 'y' | 'z') => (ka * a[k] + kc * c[k] + kb * b[k]) / s;
  return { x: mix('x'), y: mix('y'), z: mix('z') };
}

/** Největší odsazení dovnitř, které obrys snese (na mm dolů). */
export function maxInset(pts: readonly Vec2[]): number {
  let [lo, hi] = [0, 1];
  const fits = (d: number) => insetRing(pts, d) !== null;
  while (fits(hi) && hi < 1e5) hi *= 2;
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo);
}

/**
 * Zaoblení konce stěny poloměrem r: stěna zkrácená o r a oblouk do roviny konce, posunutý dovnitř (`inward`), nebo
 * ven (okraj prohlubně). Vrací `max`, když se nevejde.
 */
export function roundEnd(
  rows: readonly Row[],
  r: number,
  inward: boolean,
): { readonly rows: Row[]; readonly arc: Uvw[][] } | { readonly max: number } {
  const [first, end] = [row(rows, 0), rows.at(-1) as Row];
  const height = Math.abs(end.w - first.w);
  if (r > height + 1e-6) return { max: Math.floor(height) };
  const flat = insetRing(end.pts, inward ? r : -r);
  if (!flat || selfCrossAt(flat))
    return { max: inward ? Math.min(Math.floor(height), maxInset(end.pts)) : 0 };
  const dir = Math.sign(end.w - first.w);
  const from = rowAt(rows, end.w - dir * r);
  const kept = rows.filter((q) => (from.w - q.w) * dir > 1e-6);
  const n = filletSteps(r, endTurn(from, end, flat));
  const arc = Array.from({ length: n }, (_, k) =>
    end.pts.map((c, i) =>
      k === n - 1
        ? lift(flat[i] as Vec2, end.w)
        : arcPoint(lift(p2(from, i), from.w), lift(c, end.w), lift(flat[i] as Vec2, end.w), (k + 1) / n),
    ),
  );
  return { rows: [...kept, { ...from, smooth: true }], arc };
}

export const liftRow = (r: Row): Uvw[] => r.pts.map((q) => lift(q, r.w));
