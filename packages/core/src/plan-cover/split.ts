// Rozdělení čáry kusu na viditelné a zakryté úseky podle výšky dílů ostatních kusů.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { heightAt, nearestPart } from './height.ts';
import { boxOf, boxesMeet, type Box2, type CoverPart, type CoverPiece } from './types.ts';

/**
 * Odstup bodů po stranách čáry (mm): čára na hraně dílu není zakrytá, spára mezi díly ano. Není to celé číslo: u hrany
 * přesně 2 mm od kraje vyššího kusu by bod ležel na jeho obrysu a rozhodlo by zaokrouhlení, tedy natočení sestavy.
 */
const SIDE = 1.95;
/** Díl blíž než tohle rozhoduje o bodech vedle čáry, i když se jí nedotýká (jinak by výsledek závisel na zaokrouhlení). */
export const NEAR = SIDE + 0.15;
/** O kolik musí být díl výš, aby zakrýval (mm) – stejně vysoké kusy se nezakrývají. */
const HIGHER = 0.5;
/** Kratší viditelný zbytek mezi dvěma zakrytými úseky se nekreslí (mm). */
const CRUMB = 6;
/** Krok hledání změny na nerovném povrchu a přesnost jejího místa (mm). */
const STEP = 25;
const FINE = 0.5;

/** Kus, který může zakrýt čáru, s díly přicházejícími v úvahu. */
export interface Over {
  readonly piece: CoverPiece;
  readonly parts: readonly CoverPart[];
}

export interface Run {
  readonly points: Vec2[];
  /** Kus, který úsek zakrývá; null = úsek je vidět. */
  readonly by: Id | null;
  /** Délky zakryté jednotlivými kusy (úsek může ležet pod víc kusy za sebou). */
  readonly under: readonly (readonly [Id, number])[];
}

const at = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Parametry, kde úsečka protíná obrys nebo na ní leží jeho vrchol. */
function cutsWith(a: Vec2, b: Vec2, len: number, parts: readonly CoverPart[], out: number[]) {
  const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
  const seg = boxOf([a, b]);
  for (const part of parts) {
    if (!boxesMeet(part.box, seg, NEAR)) continue;
    for (const r of part.rings) {
      let [px, py] = [NaN, NaN];
      for (let i = 0; i <= r.length; i++) {
        const v = r[i % r.length] as Vec2;
        // Vrchol v soustavě úsečky: vzdálenost po ní a kolmo.
        const [x, y] = [(v.x - a.x) * ux + (v.y - a.y) * uy, (v.y - a.y) * ux - (v.x - a.x) * uy];
        if (Math.abs(y) < NEAR) out.push(x / len);
        if (py * y < 0) out.push((px + ((x - px) * py) / (py - y)) / len);
        [px, py] = [x, y];
      }
    }
  }
}

export interface Rules {
  readonly rank: number;
  readonly own: readonly CoverPart[];
  readonly overs: readonly Over[];
  /** Čáry kusu smějí ležet mimo jeho tělesa (vlastní značka): výška se hledá i mezi hranami dílů. */
  readonly loose: boolean;
}

/** Kus, který zakrývá bod; při víc kusech ten nejvýš. */
function coverAt(q: Rules, p: Vec2, own: number): Id | null {
  let best: { rank: number; h: number; id: Id } | null = null;
  for (const o of q.overs) {
    const h = heightAt(o.parts, p);
    if (h === null) continue;
    const { rank, id } = o.piece;
    if (rank < q.rank || (rank === q.rank && h <= own + HIGHER)) continue;
    if (!best || rank > best.rank || (rank === best.rank && h > best.h)) best = { rank, h, id };
  }
  return best?.id ?? null;
}

/** Je místo (text značky) pod vyšším kusem? */
export const isCovered = (q: Rules, p: Vec2): boolean =>
  coverAt(q, p, heightAt(q.own, p) ?? nearestPart(q.own, p)?.h ?? -Infinity) !== null;

const sidesOf = (p: Vec2, n: Vec2): [Vec2, Vec2] => [
  { x: p.x + n.x * SIDE, y: p.y + n.y * SIDE },
  { x: p.x - n.x * SIDE, y: p.y - n.y * SIDE },
];

/** Nejvyšší díl kusu v bodech; null = všechny leží mimo něj. */
function ownHeight(q: Rules, points: readonly Vec2[]): number | null {
  const own = Math.max(...points.map((x) => heightAt(q.own, x) ?? -Infinity));
  return Number.isFinite(own) ? own : null;
}

/** Zakrytí bodu čáry: zakrytá jsou obě místa těsně vedle ní. */
function stateAt(q: Rules, p: Vec2, n: Vec2): Id | null {
  const [l, r] = sidesOf(p, n);
  // Čára mimo tělesa kusu (značka přesahuje předmět) má výšku nejbližšího dílu.
  const h = ownHeight(q, [p, l, r]) ?? nearestPart(q.own, p)?.h ?? -Infinity;
  const left = coverAt(q, l, h);
  return left === null ? null : coverAt(q, r, h) && left;
}

const curved = (parts: readonly CoverPart[], box: Box2) =>
  parts.some((x) => x.heightAt && boxesMeet(x.box, box));

function segmentRuns(q: Rules, a: Vec2, b: Vec2): Run[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1e-6) return [];
  const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  const ts: number[] = [0, 1];
  cutsWith(a, b, len, q.own, ts);
  for (const o of q.overs) cutsWith(a, b, len, o.parts, ts);
  const box = boxOf([a, b]);
  const outside = (t: number) => {
    const p = at(a, b, t);
    return ownHeight(q, [p, ...sidesOf(p, n)]) === null;
  };
  const uneven =
    (q.loose && [0.05, 0.5, 0.95].some(outside)) ||
    curved(q.own, box) ||
    q.overs.some((o) => curved(o.parts, box));
  if (uneven) for (let k = 1; k * STEP < len; k++) ts.push((k * STEP) / len);
  const cuts = ts.filter((t) => t >= 0 && t <= 1).sort((x, y) => x - y);
  const state = (t: number) => stateAt(q, at(a, b, t), n);
  const bits: { t0: number; t1: number; by: Id | null }[] = [];
  let t0 = 0;
  for (const t1 of cuts) {
    if ((t1 - t0) * len < 0.05 && t1 < 1) continue;
    if (t1 <= t0) continue;
    bits.push({ t0, t1, by: state((t0 + t1) / 2) });
    t0 = t1;
  }
  if (uneven) refine(bits, state, len);
  return bits.map((x) => ({
    points: [at(a, b, x.t0), at(a, b, x.t1)],
    by: x.by,
    under: x.by ? [[x.by, (x.t1 - x.t0) * len]] : [],
  }));
}

/** Hranice viditelné a zakryté části na nerovném povrchu: půlením mezi středy sousedních úseků. */
function refine(
  bits: { t0: number; t1: number; by: Id | null }[],
  state: (t: number) => Id | null,
  len: number,
) {
  for (let i = 1; i < bits.length; i++) {
    const [p, c] = [bits[i - 1], bits[i]];
    if (!p || !c || !p.by === !c.by) continue;
    const edge = p.t1;
    const e = 0.2 / len;
    // Změna přesně na hranici úseků (obrys dílu) – nic se nehledá.
    if (!state(edge - e) === !p.by && !state(edge + e) === !c.by) continue;
    let [lo, hi] = [(p.t0 + p.t1) / 2, (c.t0 + c.t1) / 2];
    while ((hi - lo) * len > FINE) {
      const mid = (lo + hi) / 2;
      if (!state(mid) === !p.by) lo = mid;
      else hi = mid;
    }
    p.t1 = c.t0 = (lo + hi) / 2;
  }
}

const lengthOf = (r: Run) =>
  r.points.reduce((s, p, i) => {
    const o = r.points[i - 1];
    return o ? s + Math.hypot(p.x - o.x, p.y - o.y) : s;
  }, 0);

/** Spojí sousední úseky stejného stavu; `closed` i přes začátek čáry. */
function joined(runs: readonly Run[], closed: boolean): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const last = out.at(-1);
    if (last && !last.by === !r.by)
      out[out.length - 1] = {
        points: [...last.points, ...r.points.slice(1)],
        by: last.by,
        under: [...last.under, ...r.under],
      };
    else out.push(r);
  }
  const [first, last] = [out[0], out.at(-1)];
  if (closed && first && last && first !== last && !first.by === !last.by) {
    out.pop();
    out[0] = {
      points: [...last.points, ...first.points.slice(1)],
      by: first.by,
      under: [...last.under, ...first.under],
    };
  }
  return out;
}

/** Úseky čáry po sobě; celá viditelná nebo celá zakrytá čára = jeden úsek. */
export function lineRuns(q: Rules, points: readonly Vec2[], closed: boolean): Run[] {
  const n = points.length;
  const raw: Run[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++)
    raw.push(...segmentRuns(q, points[i] as Vec2, points[(i + 1) % n] as Vec2));
  const runs = joined(raw, closed);
  if (runs.length < 3 && !(closed && runs.length === 2)) return runs;
  const crumb = (r: Run, i: number) => {
    const inner = closed || (i > 0 && i < runs.length - 1);
    return inner && !r.by && lengthOf(r) < CRUMB;
  };
  const by = (i: number) => runs[(i + 1) % runs.length]?.by ?? null;
  return joined(
    runs.map((r, i) => (crumb(r, i) ? { ...r, by: by(i) } : r)),
    closed,
  );
}
