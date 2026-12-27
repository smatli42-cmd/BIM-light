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

/** Souřadnice obrázku pro oříznutou síť: obrázek leží v jedné rovině, stačí jeho první trojúhelník. */
function uvAgain(was: readonly number[], uv: readonly number[], now: readonly number[]): number[] {
  const at = (m: readonly number[], i: number): P => [m[i] ?? 0, m[i + 1] ?? 0, m[i + 2] ?? 0];
  const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const o = at(was, 0);
  const [e, f] = [sub(at(was, 3), o), sub(at(was, 6), o)];
  const [ee, ef, ff] = [dot(e, e), dot(e, f), dot(f, f)];
  const det = ee * ff - ef * ef || 1;
  const out: number[] = [];
  for (let i = 0; i + 2 < now.length; i += 3) {
    const d = sub(at(now, i), o);
    const [de, df] = [dot(d, e), dot(d, f)];
    const [s, t] = [(de * ff - df * ef) / det, (df * ee - de * ef) / det];
    for (const k of [0, 1]) {
      const [a = 0, b = 0, c = 0] = [uv[k], uv[k + 2], uv[k + 4]];
      out.push(a + (b - a) * s + (c - a) * t);
    }
  }
  return out;
}

/** Těleso s trojúhelníky oříznuté rovinami; řez dostane víko (plné těleso). null = nic nezbylo. */
export function cutMeshSolid(s: Solid, planes: readonly CutPlane3d[]): Solid | null {
  let mesh = s.mesh ?? [];
  let edges = s.edges ?? [];
  let rounded = s.rounded ?? [];
  for (const p of planes) {
    if (!reaches(mesh, p)) return null;
    // Plochá grafika na desce nemá objem, víko by jí přidalo cizí plochu.
    const cap = s.decal || s.image ? { mesh: [], edges: [] } : capOf(mesh, p);
    mesh = [...cutTriangles(mesh, p), ...cap.mesh];
    edges = [...cutSegments(edges, p), ...cap.edges];
    rounded = cutRounded(rounded, p);
  }
  const image = s.image && { data: s.image.data, uv: uvAgain(s.mesh ?? [], s.image.uv, mesh) };
  return mesh.length
    ? { ...s, mesh, ...(image && { image }), ...(s.edges && { edges }), ...(s.rounded && { rounded }) }
    : null;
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
