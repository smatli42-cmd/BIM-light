// Převzorkování obrysu na pevný počet bodů (navrh-3d-tvary 5.1, T3): přechod potřebuje prstence se stejným počtem
// bodů, které si odpovídají. Obrys se rozdělí čtyřmi krajními body (vzadu, vpravo, vpředu, vlevo) na čtvrtiny,
// takže se plášť nekroutí a obálka je přesná; ve čtvrtině se body dělí napůl podle délky a podle zatočení –
// malé zaoblení rohu dostane dost bodů a ostrý roh několik bodů v jednom místě.
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { at } from './types.ts';

/** Ostřejší zlom (rad) je roh – vždy v něm leží některý bod. */
const CORNER = (25 * Math.PI) / 180;
/** Podíl délky v rozdělení bodů, zbytek je zatočení. */
const BY_LENGTH = 0.5;
const SAME = 1e-7;

interface Curve {
  readonly pts: readonly Vec2[];
  /** Délka od začátku k bodu i (o jeden bod víc = celý obvod). */
  readonly len: readonly number[];
  readonly turn: readonly number[];
}

/** Obrys proti směru hodin bez opakovaných bodů. */
export function cleanRing(ring: readonly Vec2[]): Vec2[] {
  const out = ring.filter((p, i) => {
    const q = at(ring, (i + 1) % ring.length);
    return Math.hypot(p.x - q.x, p.y - q.y) > SAME;
  });
  return signedArea(out) < 0 ? out.reverse() : out;
}

/** Zatočení obrysu v bodě b (rad, + doleva). */
export function turnAt(a: Vec2, b: Vec2, c: Vec2): number {
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
}

function curveOf(ring: readonly Vec2[]): Curve {
  const pts = cleanRing(ring);
  const n = pts.length;
  const len = [0];
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(pts, i), at(pts, (i + 1) % n)];
    len.push(at(len, i) + Math.hypot(q.x - p.x, q.y - p.y));
  }
  const turn = pts.map((p, i) => Math.abs(turnAt(at(pts, (i + n - 1) % n), p, at(pts, (i + 1) % n))));
  return { pts, len, turn };
}

/** Poloha (délka po obvodu) krajního bodu ve směru; rovná krajní hrana = její střed. */
function extreme(c: Curve, dx: number, dy: number): number {
  const n = c.pts.length;
  const s = c.pts.map((p) => p.x * dx + p.y * dy);
  const top = Math.max(...s);
  const on = (i: number) => at(s, ((i % n) + n) % n) > top - 1e-6;
  let first = s.findIndex((_, i) => on(i) && !on(i - 1));
  if (first < 0) first = 0;
  let last = first;
  while (last - first < n - 1 && on(last + 1)) last++;
  const total = at(c.len, n);
  const end = at(c.len, last % n) + (last >= n ? total : 0);
  return ((at(c.len, first) + end) / 2) % total;
}

function pointAt(c: Curve, s: number): Vec2 {
  const n = c.pts.length;
  const total = at(c.len, n);
  const d = ((s % total) + total) % total;
  let [lo, hi] = [0, n];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at(c.len, mid) <= d) lo = mid;
    else hi = mid;
  }
  const [p, q] = [at(c.pts, lo), at(c.pts, (lo + 1) % n)];
  const span = at(c.len, lo + 1) - at(c.len, lo);
  const t = span > 0 ? Math.min(1, (d - at(c.len, lo)) / span) : 0;
  return t < 1e-9 ? p : t > 1 - 1e-9 ? q : { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}

/** Polohy `m` bodů čtvrtiny od s0 (včetně) do s1 (bez). */
function quarter(c: Curve, s0: number, s1: number, m: number): number[] {
  const n = c.pts.length;
  const total = at(c.len, n);
  // Vrcholy uvnitř čtvrtiny (i přes začátek obrysu) v pořadí po obvodu.
  const inner = [0, 1]
    .flatMap((k) => c.pts.map((_, i) => ({ s: at(c.len, i) + k * total, turn: at(c.turn, i) })))
    .filter((v) => v.s > s0 + 1e-6 && v.s < s1 - 1e-6);
  const turns = inner.reduce((a, v) => a + v.turn, 0);
  const length = s1 - s0;
  if (length < 1e-9) return Array.from({ length: m }, () => s0);
  const w = turns > 1e-9 ? BY_LENGTH : 1;
  // Uzly (podíl 0…1, poloha): vrchol se zatočením má dva uzly ve stejné poloze.
  const nodes: { f: number; s: number }[] = [{ f: 0, s: s0 }];
  let done = 0;
  for (const v of inner) {
    const f = (w * (v.s - s0)) / length;
    const part = turns > 1e-9 ? (1 - w) / turns : 0;
    nodes.push({ f: f + done * part, s: v.s });
    done += v.turn;
    nodes.push({ f: f + done * part, s: v.s });
  }
  nodes.push({ f: 1, s: s1 });
  let k = 0;
  const out = Array.from({ length: m }, (_, j) => {
    const f = j / m;
    while (k + 2 < nodes.length && at(nodes, k + 1).f < f - 1e-12) k++;
    const [a, b] = [at(nodes, k), at(nodes, k + 1)];
    return b.f - a.f < 1e-12 ? b.s : a.s + ((b.s - a.s) * (f - a.f)) / (b.f - a.f);
  });
  // Ostrý roh, do kterého žádný bod nepadl, dostane nejbližší (krajní bod čtvrtiny se nehýbe).
  for (const v of inner) {
    if (v.turn < CORNER || out.some((s) => Math.abs(s - v.s) < 1e-6)) continue;
    let best = 1;
    for (let j = 2; j < m; j++) if (Math.abs(at(out, j) - v.s) < Math.abs(at(out, best) - v.s)) best = j;
    if (m > 1) out[best] = v.s;
  }
  return out;
}

/** `n` bodů obrysu (násobek čtyř) od zadního krajního bodu proti směru hodin. */
export function sampleRing(ring: readonly Vec2[], n: number): Vec2[] {
  const c = curveOf(ring);
  const total = at(c.len, c.pts.length);
  const ends = [extreme(c, 0, -1), extreme(c, 1, 0), extreme(c, 0, 1), extreme(c, -1, 0)];
  for (let i = 1; i < 4; i++) while (at(ends, i) < at(ends, i - 1) - 1e-6) ends[i] = at(ends, i) + total;
  ends.push(at(ends, 0) + total);
  return [0, 1, 2, 3]
    .flatMap((q) => quarter(c, at(ends, q), Math.max(at(ends, q), at(ends, q + 1)), n / 4))
    .map((s) => pointAt(c, s));
}
