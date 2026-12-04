// Rameno se zabíhavými (kosými) stupni v lomu (S4a, katalog-schodiste 14; ČSN 73 4130 – šířka stupně b se
// měří na výstupní čáře, kosé stupně v nejužším místě nejméně 130 mm). Přední hrany stupňů procházejí body
// výstupní čáry po b; mimo pásmo vyrovnání jsou kolmé (rovné stupně), v pásmu kolem lomu jdou z bodu na
// vnitřním okraji přes bod výstupní čáry k vnějšímu okraji. Body na vnitřním okraji rozdělí metoda vyrovnání:
// - `proportional` (metoda úměrnosti): zúžení stupňů na vnitřním okraji roste lineárně směrem k lomu;
// - `developed` (metoda rozvinutí): rozvinutá délka vnitřního okraje v pásmu se rozdělí rovnoměrně.
// Pásmo se rozšiřuje po stupni na obě strany, dokud nejužší stupeň nemá aspoň `target` (nejvýš po sousední lom).
import { leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import { lineHits, nearestHit, pointAtLength, subPolyline } from './polyline.ts';
import { buildWalk, sampleWalk, walkAt, type Walk, type WalkTurn } from './walk.ts';

export type WinderMethod = 'proportional' | 'developed';
export const WINDER_METHODS: readonly WinderMethod[] = ['proportional', 'developed'];
export const WINDER_METHOD_NAMES: Readonly<Record<WinderMethod, string>> = {
  proportional: 'metoda úměrnosti',
  developed: 'metoda rozvinutí',
};

export interface FlightShape {
  readonly center: readonly Vec2[];
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  readonly walk: Walk;
}

export interface FlightTreads {
  /** Přední hrany k = 0…n (levý bod, pravý bod). */
  readonly edges: readonly (readonly [Vec2, Vec2])[];
  /** Obrysy stupňů 1…n: pravý okraj od hrany k−1 ke k, levý zpět (jako `stairBand`). */
  readonly outlines: readonly Vec2[][];
  /** Výstupní čára od první do poslední podstupnice. */
  readonly walk: readonly Vec2[];
  /** Nejmenší šířka kosého stupně na vnitřním okraji (mm); null = žádný kosý stupeň. */
  readonly narrowest: number | null;
}

/** Tvar ramene (okraje, výstupní čára) z osy bez podest. */
export function flightShape(center: readonly Vec2[], width: number): FlightShape | string {
  const walk = buildWalk(center, width);
  if (typeof walk === 'string') return walk;
  return { center, walk, left: offsetPolyline(center, width / 2), right: offsetPolyline(center, -width / 2) };
}

interface Zone {
  readonly side: 1 | -1;
  readonly turns: WalkTurn[];
}

/** Skupiny lomů: lomy na stejnou stranu blíž než 1,5 b mají jedno pásmo (U bez mezery mezi rameny). */
function zones(turns: readonly WalkTurn[], b: number): Zone[] {
  const out: Zone[] = [];
  for (const t of turns) {
    const z = out[out.length - 1];
    const prev = z?.turns[z.turns.length - 1];
    if (z && prev && z.side === t.side && t.from - prev.to < 1.5 * b) z.turns.push(t);
    else out.push({ side: t.side, turns: [t] });
  }
  return out;
}

interface Edge {
  l: { p: Vec2; s: number };
  r: { p: Vec2; s: number };
}

/** Kolmá hrana v bodě výstupní čáry. */
function naturalEdge(sh: FlightShape, s: number): Edge | null {
  const { p, t } = walkAt(sh.walk, s);
  const n = leftNormal(t);
  const l = nearestHit(lineHits(sh.left, p, n), 0, -1);
  const r = nearestHit(lineHits(sh.right, p, mul(n, -1)), 0, -1);
  return l && r ? { l, r } : null;
}

/** Šířky stupňů pásma na vnitřním okraji (součet = délka vnitřního okraje v pásmu). */
function innerWidths(m: number, ka: number, b: number, inner: number, peaks: number[], method: WinderMethod) {
  const D = m * b - inner;
  const R = Math.max(...peaks.map((S) => Math.max(S - ka * b, (ka + m) * b - S))) + b;
  const w = Array.from({ length: m }, (_, i) => {
    const s = (ka + i + 0.5) * b;
    return method === 'developed' ? 1 : Math.max(...peaks.map((S) => 1 - Math.abs(s - S) / R));
  });
  const sum = w.reduce((a, x) => a + x, 0);
  return w.map((x) => b - (D * x) / sum);
}

interface Plan {
  ka: number;
  kb: number;
  widths: number[];
}

/** Pásmo vyrovnání jednoho lomu (nebo skupiny) v mezích hran lo…hi. */
function planZone(
  sh: FlightShape,
  z: Zone,
  b: number,
  lo: number,
  hi: number,
  method: WinderMethod,
  target: number,
): Plan | string {
  const first = z.turns[0] as WalkTurn;
  const last = z.turns[z.turns.length - 1] as WalkTurn;
  const ka0 = Math.floor(first.from / b + 1e-9);
  const kb0 = Math.ceil(last.to / b - 1e-9);
  if (ka0 < lo || kb0 > hi)
    return 'Zabíhavé stupně se do lomu nevejdou – prodlužte ramena, nebo dejte podestu';
  const peaks = z.turns.map((t) => (t.from + t.to) / 2);
  let best: Plan | null = null;
  for (let m = 0; ; m++) {
    const ka = Math.max(lo, ka0 - m);
    const kb = Math.min(hi, kb0 + m);
    const ea = naturalEdge(sh, ka * b);
    const eb = naturalEdge(sh, kb * b);
    if (ea && eb) {
      const ua = z.side === 1 ? ea.l.s : ea.r.s;
      const ub = z.side === 1 ? eb.l.s : eb.r.s;
      const widths = innerWidths(kb - ka, ka, b, ub - ua, peaks, method);
      best = { ka, kb, widths };
      if (Math.min(...widths) >= target) return best;
    }
    if (ka === lo && kb === hi) break;
  }
  if (!best || Math.min(...best.widths) <= 1)
    return 'Zabíhavé stupně se do lomu nevejdou – prodlužte ramena, nebo dejte podestu';
  return best;
}

/** Kosé hrany pásma: bod na vnitřním okraji po šířkách pásma, přes bod výstupní čáry k vnějšímu okraji. */
function applyZone(sh: FlightShape, z: Zone, plan: Plan, edges: (Edge | null)[], b: number): string | null {
  const inner = z.side === 1 ? sh.left : sh.right;
  const outer = z.side === 1 ? sh.right : sh.left;
  const ea = edges[plan.ka];
  if (!ea) return 'Zabíhavé stupně: hrana mimo rameno';
  let u = z.side === 1 ? ea.l.s : ea.r.s;
  plan.widths.forEach((w, j) => {
    u += w;
    const k = plan.ka + j + 1;
    if (k >= plan.kb) return;
    const q = pointAtLength(inner, u);
    const p = walkAt(sh.walk, k * b).p;
    const d = norm(sub(p, q));
    const o = nearestHit(lineHits(outer, q, d), 0, 1);
    if (!o) return;
    const a = { p: q, s: u };
    edges[k] = z.side === 1 ? { l: a, r: o } : { l: o, r: a };
  });
  return null;
}

/** Hrany, obrysy stupňů a výstupní čára ramene s n nášlapy šířky b. */
export function flightTreads(
  sh: FlightShape,
  n: number,
  b: number,
  method: WinderMethod,
  target: number,
): FlightTreads | string {
  const edges: (Edge | null)[] = Array.from({ length: n + 1 }, (_, k) => naturalEdge(sh, k * b));
  const zs = zones(sh.walk.turns, b);
  let narrowest: number | null = null;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i] as Zone;
    const prev = zs[i - 1]?.turns.at(-1);
    const next = zs[i + 1]?.turns[0];
    const lo = prev ? Math.round((prev.to + (z.turns[0] as WalkTurn).from) / 2 / b) : 0;
    const hi = next ? Math.round(((z.turns.at(-1) as WalkTurn).to + next.from) / 2 / b) : n;
    const plan = planZone(sh, z, b, lo, hi, method, target);
    if (typeof plan === 'string') return plan;
    const err = applyZone(sh, z, plan, edges, b);
    if (err) return err;
    const least = Math.min(...plan.widths);
    narrowest = narrowest === null ? least : Math.min(narrowest, least);
  }
  if (edges.some((e) => !e)) return 'Zabíhavé stupně: hrana mimo rameno';
  const es = edges as Edge[];
  for (let k = 1; k <= n; k++)
    if (
      (es[k] as Edge).l.s < (es[k - 1] as Edge).l.s - 0.5 ||
      (es[k] as Edge).r.s < (es[k - 1] as Edge).r.s - 0.5
    )
      return 'Zabíhavé stupně se kříží – prodlužte ramena, nebo dejte podestu';
  const outlines = es.slice(1).map((e, i) => {
    const a = es[i] as Edge;
    return [...subPolyline(sh.right, a.r.s, e.r.s), ...subPolyline(sh.left, a.l.s, e.l.s).reverse()];
  });
  return {
    edges: es.map((e) => [e.l.p, e.r.p] as const),
    outlines,
    walk: sampleWalk(sh.walk, 0, n * b),
    narrowest,
  };
}
