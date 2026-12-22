// Prstence přechodu na síť s hranami (navrh-3d-tvary 5.1, T3): společné body jen jednou (ostrý roh, slitý okraj),
// plášť s víky nebo do kruhu a vyznačené hrany – zlomy ostřejší než mez hladkého stínování a obrysy `edge`.
import type { Vec3 } from '../covering/frame.ts';
import {
  CREASE_DEG,
  flipTriangles,
  outwardMesh,
  rimBand,
  skin,
  turnAt,
  type TriMesh,
} from '../mesh/index.ts';
import type { EdgeMark } from './custom-types.ts';
import { liftRow, type Row, type Uvw } from './loft-wall.ts';

export interface LoftRing {
  readonly pts: readonly Uvw[];
  /** Vyznačená hrana po celém obvodu; false = ani ostrý zlom se nekreslí. */
  readonly edge?: EdgeMark;
  /** Prstenec zaoblení: stěna přes něj přechází plynule, hranou není ani při hrubém dělení. */
  readonly smooth?: boolean;
  /** Obrys čeká na zaoblení (loft-fillet.ts). */
  readonly fillet?: Row['fillet'];
}

/** Prstenec řady stěny a prstence jejího zaoblení. */
export const ringOf = (r: Row): LoftRing => ({
  pts: liftRow(r),
  ...(r.edge !== undefined && { edge: r.edge }),
  ...(r.smooth && { smooth: true }),
  ...(r.fillet && { fillet: r.fillet }),
});
export const arcRings = (arc: readonly Uvw[][]): LoftRing[] => arc.map((pts) => ({ pts, smooth: true }));

/** Vyznačené hrany krajních obrysů na krajní prstence (i po zaoblení). */
export const markEnds = (rings: readonly LoftRing[], first?: EdgeMark, last?: EdgeMark): LoftRing[] =>
  rings.map((r, i) => {
    const edge = i === 0 ? first : i === rings.length - 1 ? last : undefined;
    return edge === undefined ? r : { ...r, edge };
  });

const CREASE = (CREASE_DEG * Math.PI) / 180;
const pick = <T>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length] as T;
const near = (a: Uvw, b: Uvw) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6;
const minus = (a: Uvw, b: Uvw): Uvw => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

function angle(a: Uvw, b: Uvw): number {
  const l = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
  if (l < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / l)));
}

/** Indexy bodů prstenců; bod shodný se sousedem nebo s předchozím prstencem se nezakládá znovu. */
function indexRings(rings: readonly LoftRing[], place: (p: Uvw) => Vec3) {
  const points: Vec3[] = [];
  const out: number[][] = [];
  for (const { pts } of rings) {
    const last = out.at(-1);
    const prev = rings[out.length - 1]?.pts;
    const ring: number[] = [];
    pts.forEach((p, i) => {
      if (i && near(p, pick(pts, i - 1))) ring.push(pick(ring, i - 1));
      else if (last && prev && near(p, pick(prev, i))) ring.push(pick(last, i));
      else ring.push(points.push(place(p)) - 1);
    });
    // Konec obrysu shodný se začátkem.
    const first = ring[0] as number;
    for (let i = ring.length - 1; i > 0 && near(pick(pts, i), pick(pts, 0)); i--) ring[i] = first;
    out.push(ring);
  }
  return { points, rings: out };
}

/** Nejbližší jiné body obrysu před a za bodem i (v ostrém rohu leží víc bodů na sobě). */
function around(pts: readonly Uvw[], i: number): readonly [Uvw, Uvw] {
  const [n, p] = [pts.length, pick(pts, i)];
  let [a, b] = [i - 1, i + 1];
  while (a > i - n && near(pick(pts, a), p)) a--;
  while (b < i + n && near(pick(pts, b), p)) b++;
  return [pick(pts, a), pick(pts, b)];
}

/** Směr do roviny víka (dovnitř obrysu) – zlom stěny s víkem. */
function inwardAt(ring: readonly Uvw[], i: number): Uvw {
  const [a, b] = around(ring, i);
  return { x: a.y - b.y, y: b.x - a.x, z: 0 };
}

/** Souvislé úseky obvodu, kde platí `on` (celý obvod = uzavřená čára). */
function runs(ring: readonly number[], on: readonly boolean[]): number[][] {
  const n = ring.length;
  if (on.every(Boolean)) return [[...ring, pick(ring, 0)]];
  const start = on.findIndex((v, i) => !v && pick(on, i + 1));
  if (start < 0) return [];
  const out: number[][] = [];
  for (let k = 1; k <= n; k++) {
    if (!pick(on, start + k)) continue;
    if (!pick(on, start + k - 1)) out.push([]);
    out.at(-1)?.push(pick(ring, start + k));
  }
  return out.filter((r) => new Set(r).size > 1);
}

/** Hrany po obvodu prstence `k`. */
function ringEdges(rings: readonly LoftRing[], idx: readonly number[][], wrap: boolean) {
  return rings.map((r, k): number[][] => {
    if (r.edge === false || (r.smooth && !r.edge)) return [];
    const [before, after] = [
      wrap ? pick(rings, k - 1) : rings[k - 1],
      wrap ? pick(rings, k + 1) : rings[k + 1],
    ];
    const on = r.pts.map((p, i) => {
      if (r.edge) return true;
      const from = before ? minus(p, pick(before.pts, i)) : null;
      const to = after ? minus(pick(after.pts, i), p) : null;
      const inward = inwardAt(r.pts, i);
      const back = { x: -inward.x, y: -inward.y, z: 0 };
      return angle(from ?? back, to ?? inward) > CREASE;
    });
    return runs(idx[k] as number[], on);
  });
}

/** Svislé hrany v ostrých rozích obrysů (přes rovný okraj `rims` nevedou). */
function cornerEdges(
  rings: readonly LoftRing[],
  idx: readonly number[][],
  wrap: boolean,
  rims: readonly number[],
): number[][] {
  const n = rings[0]?.pts.length ?? 0;
  const sharp = rings.map(({ pts }) =>
    pts.map((p, i) => {
      const [a, b] = around(pts, i);
      return Math.abs(turnAt(a, p, b)) > CREASE;
    }),
  );
  const seen = new Set<string>();
  const out: number[][] = [];
  // Roh, který vznikne až sevřením zaoblení, hranou není – čára musí začínat na stěně.
  const wall = new Set(rings.flatMap((r, k) => (r.smooth ? [] : (idx[k] as number[]))));
  const count = wrap ? rings.length : rings.length - 1;
  const off = (k: number) => rings[k]?.edge === false;
  for (let i = 0; i < n; i++) {
    let line: number[] | null = null;
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % rings.length;
      const [a, b] = [idx[k]?.[i] as number, idx[next]?.[i] as number];
      if (
        rims.includes(k) ||
        (off(k) && off(next)) ||
        !sharp[k]?.[i] ||
        !sharp[next]?.[i] ||
        a === b ||
        seen.has(`${a}-${b}`)
      ) {
        line = null;
        continue;
      }
      seen.add(`${a}-${b}`);
      if (line) line.push(b);
      else out.push((line = [a, b]));
    }
  }
  return out.filter((l) => l.some((v) => wall.has(v)));
}

/**
 * Síť z prstenců. `wrap` = poslední prstenec navazuje na první (průchozí otvor), jinak rovná víka. `rims` = indexy
 * prstenců, za kterými je rovný okraj mezi vnějším a vnitřním obrysem.
 */
export function loftMesh(
  rings: readonly LoftRing[],
  place: (p: Uvw) => Vec3,
  o: { readonly wrap?: boolean; readonly rims?: readonly number[] } = {},
): TriMesh {
  const { points, rings: idx } = indexRings(rings, place);
  const wrap = o.wrap ?? false;
  const side = (k: number) => ({
    ring: pick(idx, k),
    flat: pick(rings, k).pts.map((p) => ({ x: p.x, y: p.y })),
  });
  const last = rings.length - 1;
  const triangles: number[] = [];
  let from = 0;
  for (const k of o.rims ?? []) {
    triangles.push(...skin(points, idx.slice(from, k + 1), from || wrap ? {} : { start: side(0).flat }));
    // Okraj spodku průchozího otvoru jde z vnitřního prstence na vnější – v rovině je to týž pás obráceně.
    if (k === last) triangles.push(...flipTriangles(rimBand(points, side(0), side(k))));
    else triangles.push(...rimBand(points, side(k), side(k + 1)));
    from = k + 1;
  }
  if (from <= last)
    triangles.push(
      ...skin(points, idx.slice(from), { ...(!from && { start: side(0).flat }), end: side(last).flat }),
    );
  const around = ringEdges(rings, idx, wrap);
  const always = around.flatMap((l, k) => l.map(() => rings[k]?.edge === 'always'));
  const edges = [...around.flat(), ...cornerEdges(rings, idx, wrap, o.rims ?? [])];
  const forced = always.flatMap((on, i) => (on ? [i] : []));
  return outwardMesh({ points, triangles, edges, ...(forced.length && { always: forced }) });
}
