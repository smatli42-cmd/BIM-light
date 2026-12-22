// Připíchnutá přední hrana stupně (výjimka `riserLine`, stair.setStep) na zabíhavém rameni (fronta K1a-3):
// hrana leží přesně na zadané přímce mezi okraji zóny, ostatní stupně se rozdělí po výstupní čáře se stejným b
// (po tětivě, E8) mezi pevnými hranami – jako u přímého ramene. Začátek a konec zóny pevné jsou, připíchnout
// je nejde. Hrana, která nejde dodržet (mimo zónu, kříží sousední stupeň), zůstane bez použití a vrátí se
// v `ignored`.
import { dist, mid, norm, sub, type Vec2 } from '../geometry/index.ts';
import { edgeHit, lineHits, nearestHit, polyLength } from './polyline.ts';
import { sampleWalk, walkAt, type Walk } from './walk.ts';
import { chordStations, chordStep } from './walk-edges.ts';
import {
  flightTreads,
  type FlightShape,
  type FlightTreads,
  type PinnedEdge,
  type WinderMethod,
} from './winders.ts';

export type RiserPins = ReadonlyMap<number, readonly [Vec2, Vec2]>;

/** Průsečíky zadané přímky s výstupní čárou a okraji zóny; null = přímka zónu neprotíná napříč. */
function pinnedEdge(sh: FlightShape, [p, q]: readonly [Vec2, Vec2]): PinnedEdge | null {
  const d = norm(sub(q, p));
  const on = nearestHit(lineHits(sampleWalk(sh.walk, 0, sh.walk.length), mid(p, q), d), 0);
  if (!on) return null;
  const want = (e: readonly Vec2[]) => (on.s / Math.max(1, sh.walk.length)) * polyLength(e);
  const t = walkAt(sh.walk, on.s).t;
  // Směr přímky k levému okraji.
  const left = t.x * d.y - t.y * d.x > 0 ? d : { x: -d.x, y: -d.y };
  const l = edgeHit(sh.left, on.p, left, want(sh.left));
  const r = edgeHit(sh.right, on.p, { x: -left.x, y: -left.y }, want(sh.right));
  return l && r ? { s: on.s, l, r } : null;
}

/** Dělicí body 0…n: mezi pevnými body stejné b po tětivě, za posledním pevným bodem b zadané. */
function stationsBetween(w: Walk, n: number, b: number, fixed: ReadonlyMap<number, number>): number[] {
  const keys = [...fixed.keys()].sort((x, y) => x - y);
  const st = [0];
  for (let k = 1; k <= n; k++) {
    const to = keys.find((x) => x >= k);
    const from = Math.max(...keys.filter((x) => x < k));
    if (to === undefined) st.push(chordStep(w, st[k - 1] as number, b));
    else if (from === k - 1) {
      const [s0, s1] = [fixed.get(from) as number, fixed.get(to) as number];
      let c = (s1 - s0) / (to - from);
      let run: number[] = [];
      for (let i = 0; i < 20; i++) {
        run = [s0];
        while (run.length <= to - from) run.push(chordStep(w, run[run.length - 1] as number, c));
        const end = run[run.length - 1] as number;
        if (Math.abs(end - s1) < 1e-6) break;
        c *= (s1 - s0) / (end - s0);
      }
      st.push(...run.slice(1, -1), s1);
      k = to;
    }
  }
  return st;
}

/** Leží pevné body ve stejném pořadí jako hrany (aspoň 1 mm na stupeň)? */
const inOrder = (fixed: ReadonlyMap<number, number>): boolean => {
  const all = [...fixed].sort((x, y) => x[0] - y[0]);
  return all
    .slice(1)
    .every(([k, s], i) => s - (all[i] as [number, number])[1] > k - (all[i] as [number, number])[0]);
};

export interface PinnedTreads {
  readonly treads: FlightTreads;
  /** b každého stupně na výstupní čáře (tětiva). */
  readonly goings: number[];
  readonly ignored: number[];
}

/** Hrany zabíhavého ramene s připíchnutými hranami; `fit` = poslední hrana leží na konci zóny. */
export function pinnedTreads(
  sh: FlightShape,
  o: { n: number; b: number; fit: boolean; method: WinderMethod; target: number },
  pins: RiserPins,
): PinnedTreads | string {
  const { n, b } = o;
  const build = (use: ReadonlyMap<number, PinnedEdge>): { t: FlightTreads; st: number[] } | string => {
    const fixed = new Map<number, number>([[0, 0], ...[...use].map(([k, e]) => [k, e.s] as const)]);
    if (o.fit) fixed.set(n, sh.walk.length);
    if (use.size && !inOrder(fixed)) return 'připíchnuté hrany stupňů nejsou v pořadí';
    const st = use.size ? stationsBetween(sh.walk, n, b, fixed) : chordStations(sh.walk, n, b);
    const t = flightTreads(sh, n, b, o.method, o.target, { st, edges: use });
    return typeof t === 'string' ? t : { t, st };
  };
  let used: ReadonlyMap<number, PinnedEdge> = new Map();
  let best = build(used);
  const ignored: number[] = [];
  for (const [k, line] of [...pins].sort((x, y) => x[0] - y[0])) {
    const e = k > 0 && k < n ? pinnedEdge(sh, line) : null;
    const next = e && new Map([...used, [k, e] as const]);
    const r = next ? build(next) : '';
    if (!next || typeof r === 'string') ignored.push(k);
    else [used, best] = [next, r];
  }
  if (typeof best === 'string') return best;
  const at = best.st.map((s) => walkAt(sh.walk, s).p);
  const goings = used.size
    ? at.slice(1).map((p, i) => dist(p, at[i] as Vec2))
    : Array.from({ length: n }, () => b);
  return { treads: best.t, goings, ignored };
}
