// Zlomy sítě a hranol jako síť (navrh-3d-tvary, fáze B): hrany, na kterých se plochy lomí víc než `CREASE_DEG`, plochy
// ohraničené hranami a spojení úseček do lomených čar.
import type { Vec3 } from '../covering/frame.ts';
import { CREASE_DEG } from './shade.ts';
import { at, eachTriangle, type TriMesh } from './types.ts';

const CREASE = Math.cos((CREASE_DEG * Math.PI) / 180);

/** Jednotková normála každého trojúhelníku (bez plochy = nula). */
export function triangleNormals(points: readonly Vec3[], triangles: ArrayLike<number>): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i + 2 < triangles.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(points, at(triangles, i + k))) as [Vec3, Vec3, Vec3];
    const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
    const n = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    out.push({ x: n.x / l, y: n.y / l, z: n.z / l });
  }
  return out;
}

/** Hrana sítě: konce a oba trojúhelníky. */
export interface MeshEdge {
  readonly a: number;
  readonly b: number;
  readonly left: number;
  readonly right: number;
}

export const edgeKey = (a: number, b: number, n: number): number => Math.min(a, b) * n + Math.max(a, b);

export function meshEdges(triangles: ArrayLike<number>, pointCount: number): MeshEdge[] {
  const open = new Map<number, { a: number; b: number; t: number }>();
  const out: MeshEdge[] = [];
  for (let i = 0; i < triangles.length; i++) {
    const [a, b] = [at(triangles, i), at(triangles, i % 3 === 2 ? i - 2 : i + 1)];
    const key = edgeKey(a, b, pointCount);
    const t = Math.floor(i / 3);
    const other = open.get(key);
    if (other) {
      out.push({ a: other.a, b: other.b, left: other.t, right: t });
      open.delete(key);
    } else open.set(key, { a, b, t });
  }
  return out;
}

export const isCrease = (n: readonly Vec3[], { left, right }: MeshEdge): boolean => {
  const [p, q] = [at(n, left), at(n, right)];
  return p.x * q.x + p.y * q.y + p.z * q.z < CREASE;
};

/** Číslo plochy každého trojúhelníku: plochy dělí vyznačené hrany a zlomy. */
export function facePatches(m: TriMesh): Uint32Array {
  const n = m.points.length;
  const marked = new Set(m.edges.flatMap((l) => l.slice(1).map((b, i) => edgeKey(at(l, i), b, n))));
  const count = m.triangles.length / 3;
  const root = Uint32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (at(root, r) !== r) r = root[r] = at(root, at(root, r));
    return r;
  };
  const normals = triangleNormals(m.points, m.triangles);
  for (const e of meshEdges(m.triangles, n))
    if (!marked.has(edgeKey(e.a, e.b, n)) && !isCrease(normals, e)) root[find(e.left)] = find(e.right);
  return root.map((_, i) => find(i));
}

/** Úsečky (dvojice indexů) spojené do lomených čar; uzavřená končí bodem, kterým začala. */
export function chainEdges(pairs: readonly (readonly [number, number])[]): number[][] {
  const around = new Map<number, number[]>();
  pairs.forEach(([a, b], i) => {
    for (const v of [a, b]) around.set(v, [...(around.get(v) ?? []), i]);
  });
  const used = new Set<number>();
  const walk = (start: number, first: number): number[] => {
    const line = [start];
    for (let i: number | undefined = first, v = start; i !== undefined;) {
      used.add(i);
      const [a, b] = at(pairs, i);
      v = a === v ? b : a;
      line.push(v);
      const near: readonly number[] = around.get(v) ?? [];
      i = near.length === 2 ? near.find((k) => !used.has(k)) : undefined;
    }
    return line;
  };
  const out: number[][] = [];
  for (const [v, list] of around)
    if (list.length !== 2) for (const i of list) if (!used.has(i)) out.push(walk(v, i));
  pairs.forEach(([a], i) => {
    if (!used.has(i)) out.push(walk(a, i));
  });
  return out;
}

/** Mnohostěn z rovinných stěn (normály ven) jako síť s vyznačenými zlomy. */
export function facesMesh(faces: readonly (readonly Vec3[])[]): TriMesh {
  const index = new Map<string, number>();
  const points: Vec3[] = [];
  const id = (p: Vec3) => {
    const key = [p.x, p.y, p.z].map((v) => Math.round(v * 1e5)).join();
    const old = index.get(key);
    if (old !== undefined) return old;
    index.set(key, points.length);
    return points.push(p) - 1;
  };
  const triangles: number[] = [];
  for (const f of faces) {
    const all = f.map(id);
    const ring = all.filter((v, i) => v !== at(all, (i + 1) % all.length));
    for (let i = 1; i + 1 < ring.length; i++) triangles.push(at(ring, 0), at(ring, i), at(ring, i + 1));
  }
  const normals = triangleNormals(points, triangles);
  const sharp = meshEdges(triangles, points.length).filter((e) => isCrease(normals, e));
  return { points, triangles, edges: chainEdges(sharp.map((e) => [e.a, e.b] as const)) };
}

/** Trojúhelníky, které zůstanou po vynechání nepoužitých bodů. */
export function compactMesh(points: readonly Vec3[], triangles: ArrayLike<number>) {
  const map = new Map<number, number>();
  const used: Vec3[] = [];
  const out: number[] = [];
  eachTriangle({ points, triangles: Array.from(triangles), edges: [] }, (...t) => {
    for (const v of t) {
      if (!map.has(v)) map.set(v, used.push(at(points, v)) - 1);
      out.push(map.get(v) as number);
    }
  });
  return { points: used, triangles: out };
}
