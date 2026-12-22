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

function kernelMesh(m: TriMesh): KernelMesh {
  return {
    points: Float64Array.from(m.points.flatMap((p) => [p.x, p.y, p.z])),
    triangles: Uint32Array.from(m.triangles),
    faces: facePatches(m),
  };
}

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

type Kind = 'none' | 'edge' | 'always';

/** Vyznačené hrany vstupní sítě: je úsečka výsledku (její konce) kus některé z nich? */
function marksOf(m: TriMesh): (p: Vec3, q: Vec3) => Kind {
  const n = m.points.length;
  const known = new Map(m.points.map((p, i) => [keyOf(p), i]));
  const kinds = new Map<number, Kind>();
  const onMark = new Set<number>();
  const always = new Set(m.always ?? []);
  const segments: { a: Vec3; b: Vec3; kind: Kind }[] = [];
  m.edges.forEach((line, e) => {
    const kind = always.has(e) ? 'always' : 'edge';
    line.slice(1).forEach((b, i) => {
      const a = at(line, i);
      kinds.set(edgeKey(a, b, n), kind);
      onMark.add(a).add(b);
      segments.push({ a: at(m.points, a), b: at(m.points, b), kind });
    });
  });
  return (p, q) => {
    const [i, j] = [known.get(keyOf(p)), known.get(keyOf(q))];
    const own = i !== undefined && j !== undefined && kinds.get(edgeKey(i, j, n));
    if (own) return own;
    // Úsečka zkrácená řezem nebo spojená z několika: střed leží na vyznačené hraně a má její směr.
    if ((i !== undefined && !onMark.has(i)) || (j !== undefined && !onMark.has(j))) return 'none';
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 };
    return segments.find((s) => near(mid, s.a, s.b) && parallel(p, q, s.a, s.b))?.kind ?? 'none';
  };
}

export interface Subtraction {
  /** Výsledek; null = nic nezbylo. */
  readonly mesh: TriMesh | null;
  /** Která odečtená tělesa se dílu dotkla (pořadí v `subs`). */
  readonly touched: ReadonlySet<number>;
}

/** Sjednotí `adds` a odečte `subs`. Neplatná síť = výjimka knihovny. */
export function subtractMeshes(
  kernel: SolidKernel,
  adds: readonly TriMesh[],
  subs: readonly TriMesh[],
): Subtraction {
  const r = kernel.subtract(adds.map(kernelMesh), subs.map(kernelMesh));
  const all: Vec3[] = Array.from({ length: r.points.length / 3 }, (_, i) => ({
    x: at(r.points, 3 * i),
    y: at(r.points, 3 * i + 1),
    z: at(r.points, 3 * i + 2),
  }));
  const { points, triangles } = compactMesh(all, r.triangles);
  const touched = new Set(Array.from(r.source, (s) => s - adds.length).filter((s) => s >= 0));
  if (!triangles.length) return { mesh: null, touched: new Set(subs.keys()) };
  const marks = [...adds, ...subs].map(marksOf);
  const normals = triangleNormals(points, triangles);
  const found: Record<'edge' | 'always', [number, number][]> = { edge: [], always: [] };
  for (const e of meshEdges(triangles, points.length)) {
    const [s, t] = [at(r.source, e.left), at(r.source, e.right)];
    const kind =
      s === t ? at(marks, s)(at(points, e.a), at(points, e.b)) : isCrease(normals, e) ? 'edge' : 'none';
    if (kind !== 'none') found[kind].push([e.a, e.b]);
  }
  const [edges, forced] = [chainEdges(found.edge), chainEdges(found.always)];
  const always = forced.map((_, i) => edges.length + i);
  return {
    mesh: { points, triangles, edges: [...edges, ...forced], ...(always.length && { always }) },
    touched,
  };
}
