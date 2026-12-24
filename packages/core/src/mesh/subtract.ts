// Odečtení těles (STAV-tvary-3d O): sítě připraví pro knihovnu a výsledku vrátí vyznačené hrany – co zbylo z původních
// a nové ostré hrany, kde se povrch dílu protíná s odečteným tvarem.
import type { Vec3 } from '../covering/frame.ts';
import {
  chainEdges,
  compactMesh,
  edgeKey,
  facePatches,
  isCrease,
  meshEdges,
  triangleNormals,
} from './crease.ts';
import type { KernelMesh, SolidKernel } from './kernel.ts';
import { at, type TriMesh } from './types.ts';

/** Bod leží na vyznačené hraně, když je k ní blíž než tolik (mm). */
const ON_EDGE = 1e-3;

/** Vypočte pro síť jednou; stejná tělesa se při zaoblení spoje sjednocují dvakrát. */
function perMesh<T>(make: (m: TriMesh) => T): (m: TriMesh) => T {
  const known = new WeakMap<TriMesh, { readonly out: T }>();
  return (m) => {
    const own = known.get(m) ?? { out: make(m) };
    known.set(m, own);
    return own.out;
  };
}

const kernelMesh = perMesh((m): KernelMesh => ({
  points: Float64Array.from(m.points.flatMap((p) => [p.x, p.y, p.z])),
  triangles: Uint32Array.from(m.triangles),
  faces: facePatches(m),
}));

const keyOf = (p: Vec3) => `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;

function near(p: Vec3, a: Vec3, b: Vec3): boolean {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const off = (v: number, u: number, d: number) => Math.abs(v - u - d / 2) > Math.abs(d) / 2 + ON_EDGE;
  if (off(p.x, a.x, dx) || off(p.y, a.y, dy) || off(p.z, a.z, dz)) return false;
  const l2 = dx * dx + dy * dy + dz * dz;
  const t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l2 : 0;
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy, p.z - a.z - k * dz) < ON_EDGE;
}

/** Leží úsečky v jednom směru (úsek hrany složený z několika)? */
function parallel(p: Vec3, q: Vec3, a: Vec3, b: Vec3): boolean {
  const [ux, uy, uz] = [q.x - p.x, q.y - p.y, q.z - p.z];
  const [vx, vy, vz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  return Math.abs(ux * vx + uy * vy + uz * vz) > 0.9999 * Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz);
}

export type Kind = 'none' | 'edge' | 'always';

interface Segment {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly kind: Kind;
}
const AXES = ['x', 'y', 'z'] as const;
const BINS = 64;

/** Úsečky, které mohou vést bodem: přihrádky podle každé osy, vezme se ta nejkratší. */
function segmentsAt(list: readonly Segment[]): (p: Vec3) => readonly Segment[] {
  const slabs = AXES.map((k) => {
    const all = list.flatMap((s) => [s.a[k], s.b[k]]);
    const lo = all.reduce((x, y) => Math.min(x, y), Infinity) - 1;
    const step = (all.reduce((x, y) => Math.max(x, y), -Infinity) + 1 - lo) / BINS;
    const bins: Segment[][] = Array.from({ length: BINS }, () => []);
    const bin = (v: number) => Math.floor((v - lo) / step);
    for (const s of list) {
      const [from, to] = s.a[k] < s.b[k] ? [s.a[k], s.b[k]] : [s.b[k], s.a[k]];
      for (let i = bin(from - ON_EDGE); i <= bin(to + ON_EDGE); i++) bins[i]?.push(s);
    }
    return (p: Vec3) => bins[bin(p[k])] ?? [];
  });
  return (p) => slabs.map((f) => f(p)).reduce((x, y) => (y.length < x.length ? y : x));
}

/** Vyznačené hrany vstupní sítě: je úsečka výsledku (její konce) kus některé z nich? */
export const marksOf = perMesh(findMarks);

function findMarks(m: TriMesh): (p: Vec3, q: Vec3) => Kind {
  const n = m.points.length;
  const known = new Map(m.points.map((p, i) => [keyOf(p), i]));
  const kinds = new Map<number, Kind>();
  const onMark = new Set<number>();
  const always = new Set(m.always ?? []);
  const segments: Segment[] = [];
  m.edges.forEach((line, e) => {
    const kind = always.has(e) ? 'always' : 'edge';
    line.slice(1).forEach((b, i) => {
      const a = at(line, i);
      kinds.set(edgeKey(a, b, n), kind);
      onMark.add(a).add(b);
      segments.push({ a: at(m.points, a), b: at(m.points, b), kind });
    });
  });
  const around = segmentsAt(segments);
  return (p, q) => {
    const [i, j] = [known.get(keyOf(p)), known.get(keyOf(q))];
    const own = i !== undefined && j !== undefined && kinds.get(edgeKey(i, j, n));
    if (own) return own;
    // Úsečka zkrácená řezem nebo spojená z několika: střed leží na vyznačené hraně a má její směr.
    if ((i !== undefined && !onMark.has(i)) || (j !== undefined && !onMark.has(j))) return 'none';
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 };
    return around(mid).find((s) => near(mid, s.a, s.b) && parallel(p, q, s.a, s.b))?.kind ?? 'none';
  };
}

export interface Subtraction {
  /** Výsledek; null = nic nezbylo. */
  readonly mesh: TriMesh | null;
  /** Která odečtená tělesa se dílu dotkla (pořadí v `subs`). */
  readonly touched: ReadonlySet<number>;
}

/** Hrana výsledku: konce, druh čáry a u spoje dvou těles jejich pořadí (nejdřív `adds`, pak `subs`). */
export interface CombinedEdge {
  readonly a: number;
  readonly b: number;
  readonly kind: Kind;
  readonly seam?: readonly [number, number];
}

export interface Combined {
  readonly points: readonly Vec3[];
  readonly triangles: readonly number[];
  /** Ze kterého tělesa trojúhelník je. */
  readonly source: ArrayLike<number>;
  /** Vyznačené hrany a všechny hrany spojů. */
  readonly edges: readonly CombinedEdge[];
}

/** Sjednotí `adds` a odečte `subs`; vyznačené hrany zůstanou, ostrý spoj dvou těles je nová hrana. */
export function combineMeshes(
  kernel: SolidKernel,
  adds: readonly TriMesh[],
  subs: readonly TriMesh[],
): Combined {
  const { source, ...r } = kernel.subtract(adds.map(kernelMesh), subs.map(kernelMesh));
  const all: Vec3[] = Array.from({ length: r.points.length / 3 }, (_, i) => ({
    x: at(r.points, 3 * i),
    y: at(r.points, 3 * i + 1),
    z: at(r.points, 3 * i + 2),
  }));
  const { points, triangles } = compactMesh(all, r.triangles);
  if (!triangles.length) return { points, triangles, source, edges: [] };
  const marks = [...adds, ...subs].map(marksOf);
  const normals = triangleNormals(points, triangles);
  const edges = meshEdges(triangles, points.length).flatMap((e): CombinedEdge[] => {
    const [s, t] = [at(source, e.left), at(source, e.right)];
    const own = { a: e.a, b: e.b };
    if (s !== t) return [{ ...own, kind: isCrease(normals, e) ? 'edge' : 'none', seam: [s, t] }];
    const kind = at(marks, s)(at(points, e.a), at(points, e.b));
    return kind === 'none' ? [] : [{ ...own, kind }];
  });
  return { points, triangles, source, edges };
}

/** Síť s vyznačenými hranami z úseček. */
export function markedMesh(
  points: readonly Vec3[],
  triangles: readonly number[],
  marks: readonly { readonly a: number; readonly b: number; readonly kind: Kind }[],
): TriMesh {
  const lines = (kind: Kind) =>
    chainEdges(marks.filter((e) => e.kind === kind).map((e) => [e.a, e.b] as const));
  const [edges, forced] = [lines('edge'), lines('always')];
  const always = forced.map((_, i) => edges.length + i);
  return { points, triangles, edges: [...edges, ...forced], ...(always.length && { always }) };
}

/** Sjednotí `adds` a odečte `subs`. Neplatná síť = výjimka knihovny. */
export function subtractMeshes(
  kernel: SolidKernel,
  adds: readonly TriMesh[],
  subs: readonly TriMesh[],
): Subtraction {
  const r = combineMeshes(kernel, adds, subs);
  if (!r.triangles.length) return { mesh: null, touched: new Set(subs.keys()) };
  const touched = new Set(Array.from(r.source, (s) => s - adds.length).filter((s) => s >= 0));
  return { mesh: markedMesh(r.points, r.triangles, r.edges), touched };
}
