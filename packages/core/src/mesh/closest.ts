// Nejbližší bod povrchu sítě (STAV-tvary-3d J, L): trojúhelníky ve stromu obálek, dotaz projde jen ty, které můžou být
// blíž než dosavadní nejlepší. Strom se staví jednou na síť.
import type { Vec3 } from '../covering/frame.ts';
import { at, type TriMesh } from './types.ts';
import { add, cross, dot, sub, unit } from './vec.ts';

export interface Closest {
  readonly p: Vec3;
  readonly d: number;
  /** Normála trojúhelníku, na kterém bod leží. */
  readonly n: Vec3;
  /** Pořadí trojúhelníku v síti. */
  readonly tri: number;
}
/** Nejbližší bod do vzdálenosti `max`; null = povrch je dál. */
export type ClosestQuery = (p: Vec3, max?: number) => Closest | null;

type Box = readonly [number, number, number, number, number, number];
interface Node {
  readonly box: Box;
  readonly kids?: readonly [Node, Node];
  readonly tris?: readonly number[];
}
type Tri = readonly [Vec3, Vec3, Vec3];

const LEAF = 6;

/** Nejbližší bod trojúhelníku (Ericson, Real-Time Collision Detection 5.1.5). */
export function onTriangle(p: Vec3, [a, b, c]: Tri): Vec3 {
  const [ab, ac, ap] = [sub(b, a), sub(c, a), sub(p, a)];
  const [d1, d2] = [dot(ab, ap), dot(ac, ap)];
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b);
  const [d3, d4] = [dot(ab, bp), dot(ac, bp)];
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3 || 1));
  const cp = sub(p, c);
  const [d5, d6] = [dot(ab, cp), dot(ac, cp)];
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6 || 1));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6 || 1));
  const k = 1 / (va + vb + vc);
  return add(add(a, ab, vb * k), ac, vc * k);
}

const boxOf = (pts: readonly Vec3[]): Box => {
  let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    [x0, x1] = [Math.min(x0, p.x), Math.max(x1, p.x)];
    [y0, y1] = [Math.min(y0, p.y), Math.max(y1, p.y)];
    [z0, z1] = [Math.min(z0, p.z), Math.max(z1, p.z)];
  }
  return [x0, y0, z0, x1, y1, z1];
};

const gap = (v: number, lo: number, hi: number) => (v < lo ? lo - v : v > hi ? v - hi : 0);
/** Čtverec vzdálenosti bodu od obálky. */
const boxDist2 = (p: Vec3, b: Box) =>
  gap(p.x, b[0], b[3]) ** 2 + gap(p.y, b[1], b[4]) ** 2 + gap(p.z, b[2], b[5]) ** 2;

function build(list: readonly number[], tris: readonly Tri[], mids: readonly Vec3[]): Node {
  const box = boxOf(list.flatMap((i) => at(tris, i)));
  if (list.length <= LEAF) return { box, tris: list };
  const [dx, dy, dz] = [box[3] - box[0], box[4] - box[1], box[5] - box[2]];
  const k = dx >= dy && dx >= dz ? 'x' : dy >= dz ? 'y' : 'z';
  const sorted = [...list].sort((i, j) => at(mids, i)[k] - at(mids, j)[k]);
  const half = sorted.length >> 1;
  return { box, kids: [build(sorted.slice(0, half), tris, mids), build(sorted.slice(half), tris, mids)] };
}

const QUERIES = new WeakMap<TriMesh, ClosestQuery>();

function make(m: TriMesh): ClosestQuery {
  const tris = Array.from(
    { length: m.triangles.length / 3 },
    (_, i): Tri => [0, 1, 2].map((k) => at(m.points, at(m.triangles, 3 * i + k))) as [Vec3, Vec3, Vec3],
  );
  const mids = tris.map(([a, b, c]) => ({ x: a.x + b.x + c.x, y: a.y + b.y + c.y, z: a.z + b.z + c.z }));
  const root = build([...tris.keys()], tris, mids);
  return (p, max = Infinity) => {
    let [best, tri, q]: [number, number, Vec3] = [max * max, -1, p];
    const visit = (node: Node): void => {
      if (boxDist2(p, node.box) >= best) return;
      if (node.kids) {
        const [a, b] = node.kids;
        const near = boxDist2(p, a.box) <= boxDist2(p, b.box);
        visit(near ? a : b);
        visit(near ? b : a);
        return;
      }
      for (const i of node.tris ?? []) {
        const c = onTriangle(p, at(tris, i));
        const d2 = (c.x - p.x) ** 2 + (c.y - p.y) ** 2 + (c.z - p.z) ** 2;
        if (d2 < best) [best, tri, q] = [d2, i, c];
      }
    };
    visit(root);
    if (tri < 0) return null;
    const [a, b, c] = at(tris, tri);
    return { p: q, d: Math.sqrt(best), n: unit(cross(sub(b, a), sub(c, a))), tri };
  };
}

/** Dotaz na nejbližší bod povrchu sítě. */
export function closestOn(m: TriMesh): ClosestQuery {
  const old = QUERIES.get(m);
  if (old) return old;
  const own = m.triangles.length ? make(m) : () => null;
  QUERIES.set(m, own);
  return own;
}
