// Oříznutí obecných těles (trojúhelníky a hrany, např. střecha) rovinou a ořezovým kvádrem.
import type { CutPlane3d } from '../view-3d/types.ts';
import { capOf, crossPoint } from './clip-cap.ts';
import type { Solid } from './solids.ts';

type P = [number, number, number];

/** Trojúhelníky [x, y, z, …] oříznuté rovinou (zůstane strana ve směru normály). */
export function cutTriangles(pos: readonly number[], p: CutPlane3d): number[] {
  const { origin: o, normal: n } = p;
  const d = (q: P) => (q[0] - o.x) * n.x + (q[1] - o.y) * n.y + (q[2] - o.z) * n.z;
  const out: number[] = [];
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const tri = [0, 3, 6].map((k) => pos.slice(i + k, i + k + 3) as P);
    const poly: P[] = [];
    tri.forEach((a, k) => {
      const b = tri[(k + 1) % 3] as P;
      const [da, db] = [d(a), d(b)];
      if (da >= 0) poly.push(a);
      if (da >= 0 !== db >= 0) poly.push(crossPoint(a, b, da, db));
    });
    for (let j = 1; j + 1 < poly.length; j++)
      out.push(...(poly[0] as P), ...(poly[j] as P), ...(poly[j + 1] as P));
  }
  return out;
}

/** Úsečky [x, y, z, x, y, z, …] oříznuté rovinou (zůstane strana ve směru normály). */
export function cutSegments(pos: readonly number[], p: CutPlane3d): number[] {
  const { origin: o, normal: n } = p;
  const d = (i: number) =>
    ((pos[i] ?? 0) - o.x) * n.x + ((pos[i + 1] ?? 0) - o.y) * n.y + ((pos[i + 2] ?? 0) - o.z) * n.z;
  const out: number[] = [];
  for (let i = 0; i + 5 < pos.length; i += 6) {
    const [da, db] = [d(i), d(i + 3)];
    if (da < 0 && db < 0) continue;
    const a = pos.slice(i, i + 3);
    const b = pos.slice(i + 3, i + 6);
    const t = da / (da - db);
    const at = a.map((v, k) => v + ((b[k] ?? 0) - v) * t);
    out.push(...(da >= 0 ? a : at), ...(db >= 0 ? b : at));
  }
  return out;
}

/** Zaoblené hrany (úsečka a dvě normály) oříznuté rovinou. */
function cutRounded(src: readonly number[], p: CutPlane3d): number[] {
  const out: number[] = [];
  for (let i = 0; i + 11 < src.length; i += 12) {
    const line = cutSegments(src.slice(i, i + 6), p);
    if (line.length) out.push(...line, ...src.slice(i + 6, i + 12));
  }
  return out;
}

/** Zbytek tenčí než tolik (mm) se zahodí – stejně jako u svislých hranolů (clip-plane.ts, clip.ts). */
const EPS = 0.5;

/** Leží něco ze sítě na zachované straně roviny? (Líc přesně v rovině ne – zbyl by z tělesa plochý list.) */
function reaches(pos: readonly number[], { origin: o, normal: n }: CutPlane3d): boolean {
  const least = EPS * Math.hypot(n.x, n.y, n.z);
  for (let i = 0; i + 2 < pos.length; i += 3) {
    const [x = 0, y = 0, z = 0] = [pos[i], pos[i + 1], pos[i + 2]];
    if ((x - o.x) * n.x + (y - o.y) * n.y + (z - o.z) * n.z >= least) return true;
  }
  return false;
}

/** Těleso s trojúhelníky oříznuté rovinami; řez dostane víko (plné těleso). null = nic nezbylo. */
export function cutMeshSolid(s: Solid, planes: readonly CutPlane3d[]): Solid | null {
  let mesh = s.mesh ?? [];
  let edges = s.edges ?? [];
  let rounded = s.rounded ?? [];
  for (const p of planes) {
    if (!reaches(mesh, p)) return null;
    const cap = capOf(mesh, p);
    mesh = [...cutTriangles(mesh, p), ...cap.mesh];
    edges = [...cutSegments(edges, p), ...cap.edges];
    rounded = cutRounded(rounded, p);
  }
  return mesh.length ? { ...s, mesh, ...(s.edges && { edges }), ...(s.rounded && { rounded }) } : null;
}

/** Roviny ořezového kvádru (zůstane vnitřek). */
export function boxPlanes(b: {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}): CutPlane3d[] {
  return [
    { origin: b.min, normal: { x: 1, y: 0, z: 0 } },
    { origin: b.min, normal: { x: 0, y: 1, z: 0 } },
    { origin: b.min, normal: { x: 0, y: 0, z: 1 } },
    { origin: b.max, normal: { x: -1, y: 0, z: 0 } },
    { origin: b.max, normal: { x: 0, y: -1, z: 0 } },
    { origin: b.max, normal: { x: 0, y: 0, z: -1 } },
  ];
}
