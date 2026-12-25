// Trojúhelníková síť zaměření (navrh-teren 3.3): Delaunay přes body geodeta, dlouhé trojúhelníky na okraji pryč.
// Každý bod přitom v síti zůstane a síť drží pohromadě, takže bod geodeta má v terénu vždy přesně svou výšku.
import Constrainautor from '@kninnug/constrainautor';
import Delaunator from 'delaunator';
import type { JtskPoint } from '../types.ts';
import { weave, type Crossing } from './edge-net.ts';
import type { Strand } from './edges.ts';

export type Point3 = readonly [e: number, n: number, z: number];

export interface Tin {
  readonly points: readonly Point3[];
  /** Trojice indexů proti směru hodin. */
  readonly triangles: readonly (readonly [number, number, number])[];
  /** Okraj sítě: úsečky mezi body, plocha je vlevo. */
  readonly border: readonly (readonly [number, number])[];
  /** Kde se terénní hrany kříží. */
  readonly crossings?: readonly Crossing[];
}

const gap = (a: Point3, b: Point3) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Body bez opakování na stejném místě (1 cm); platí pozdější. */
export function distinct(points: readonly Point3[]): Point3[] {
  const at = new Map<string, Point3>();
  for (const p of points) at.set(`${Math.round(p[0] * 100)} ${Math.round(p[1] * 100)}`, p);
  return [...at.values()];
}

/** Jde a → b → c proti směru hodin? */
const turns = (a: Point3, b: Point3, c: Point3) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;

const next = (e: number) => (e % 3 === 2 ? e - 2 : e + 1);
const prev = (e: number) => (e % 3 === 0 ? e + 2 : e - 1);

type Links = readonly (readonly [number, number])[];

/** Odebírá okrajové trojúhelníky s nejdelší hranou nad `limit`, dokud by tím žádný bod nebo povinná hrana nevypadly. */
function trim(
  d: Delaunator<ArrayLike<number>>,
  points: readonly Point3[],
  limit: number,
  links: Links,
): Uint8Array {
  const { triangles: t, halfedges: h } = d;
  const gone = new Uint8Array(t.length / 3);
  const edge = new Uint8Array(points.length);
  const at = (e: number) => points[t[e] as number] as Point3;
  const length = (e: number) => gap(at(e), at(next(e)));
  const fixed = new Set(links.map(([i, j]) => Math.min(i, j) * points.length + Math.max(i, j)));
  const isFixed = (e: number) => {
    const [i, j] = [t[e] as number, t[next(e)] as number];
    return fixed.has(Math.min(i, j) * points.length + Math.max(i, j));
  };
  const queue: { e: number; size: number }[] = [];
  const add = (e: number) => {
    edge[t[e] as number] = 1;
    edge[t[next(e)] as number] = 1;
    const size = length(e);
    if (size <= limit || isFixed(e)) return;
    let [lo, hi] = [0, queue.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((queue[mid] as { size: number }).size < size) lo = mid + 1;
      else hi = mid;
    }
    queue.splice(lo, 0, { e, size });
  };
  for (let e = 0; e < h.length; e++) if (h[e] === -1) add(e);
  for (let q = queue.pop(); q; q = queue.pop()) {
    const tri = Math.floor(q.e / 3);
    // Protější bod už na okraji leží: odebráním by se síť rozpadla nebo bod ztratila.
    if (gone[tri] || edge[t[prev(q.e)] as number]) continue;
    gone[tri] = 1;
    for (const e of [next(q.e), prev(q.e)]) {
      const twin = h[e] as number;
      if (twin >= 0) add(twin);
    }
  }
  return gone;
}

/** Leží bod uvnitř obrysu? */
export function insideRing(ring: readonly JtskPoint[], e: number, n: number): boolean {
  let inside = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as JtskPoint;
    if (a[1] > n !== b[1] > n && e < a[0] + ((n - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
  });
  return inside;
}

/** Povinné hrany do sítě: žádný trojúhelník přes ně nepřejde. */
function constrain(d: Delaunator<ArrayLike<number>>, links: Links) {
  if (!links.length || !d.triangles.length) return;
  const bound = new Constrainautor(d);
  for (const [a, b] of links)
    try {
      bound.constrainOne(a, b);
    } catch {
      // Hrana, kterou knihovna neumí (prochází bodem na mez přesnosti): ostatní platí.
    }
}

/**
 * Síť bodů a povinných hran; méně než tři body nebo body v přímce = null. `ring` nechá jen trojúhelníky uvnitř hranice.
 */
export function buildTin(
  all: readonly Point3[],
  maxEdge: number,
  ring?: readonly JtskPoint[],
  strands: readonly Strand[] = [],
): Tin | null {
  const { points, links, crossings } = weave(distinct(all), strands);
  if (points.length < 3) return null;
  // Souřadnice od prvního bodu: jinak by rozdíly v centimetrech zanikly v milionech.
  const [e0, n0] = points[0] as Point3;
  const flat = new Float64Array(points.length * 2);
  points.forEach((p, i) => flat.set([p[0] - e0, p[1] - n0], i * 2));
  const d = new Delaunator(flat);
  constrain(d, links);
  const gone = ring ? new Uint8Array(d.triangles.length / 3) : trim(d, points, maxEdge, links);
  if (ring)
    for (let k = 0; k < gone.length; k++) {
      const [a, b, c] = [0, 1, 2].map((i) => points[d.triangles[3 * k + i] as number] as Point3) as [Point3, Point3, Point3]; // prettier-ignore
      if (!insideRing(ring, (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3)) gone[k] = 1;
    }
  const triangles: [number, number, number][] = [];
  const border: [number, number][] = [];
  for (let k = 0; k < gone.length; k++) {
    if (gone[k]) continue;
    const [a, b, c] = [0, 1, 2].map((i) => d.triangles[3 * k + i] as number) as [number, number, number];
    const left = turns(points[a] as Point3, points[b] as Point3, points[c] as Point3);
    triangles.push(left ? [a, b, c] : [a, c, b]);
    for (let i = 0; i < 3; i++) {
      const twin = d.halfedges[3 * k + i] as number;
      if (twin >= 0 && !gone[Math.floor(twin / 3)]) continue;
      const [p, q] = [d.triangles[3 * k + i] as number, d.triangles[next(3 * k + i)] as number];
      border.push(left ? [p, q] : [q, p]);
    }
  }
  return triangles.length ? { points, triangles, border, ...(crossings.length && { crossings }) } : null;
}
