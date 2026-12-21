// Kontrola sítě (navrh-3d-tvary 7.1, T1): uzavřenost (každou hranu mají právě dva trojúhelníky v opačném směru),
// kladný objem a limit trojúhelníků. Neuzavřená síť nejde řezat – hlásí se už při výpočtu šablony.
import type { Vec3 } from '../covering/frame.ts';
import { at, eachTriangle, MAX_TRIANGLES, triangleCount, type TriMesh } from './types.ts';

/** Objem (mm³) se znaménkem: kladný = normály ven. */
export function meshVolume(m: TriMesh): number {
  const o = m.points[0];
  if (!o) return 0;
  let v = 0;
  eachTriangle(m, (i, j, k) => {
    const [a, b, c] = [at(m.points, i), at(m.points, j), at(m.points, k)];
    const [ax, ay, az] = [a.x - o.x, a.y - o.y, a.z - o.z];
    const [bx, by, bz] = [b.x - o.x, b.y - o.y, b.z - o.z];
    const [cx, cy, cz] = [c.x - o.x, c.y - o.y, c.z - o.z];
    v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  });
  return v / 6;
}

/** Mají všechny hrany právě dva trojúhelníky v opačném směru? */
export function isClosedMesh(m: TriMesh): boolean {
  const n = m.points.length;
  const seen = new Set<number>();
  let ok = m.triangles.length > 0;
  const add = (a: number, b: number) => {
    const k = a * n + b;
    if (a === b || seen.has(k)) ok = false;
    seen.add(k);
  };
  eachTriangle(m, (a, b, c) => {
    add(a, b);
    add(b, c);
    add(c, a);
  });
  if (!ok) return false;
  for (const k of seen) if (!seen.has((k % n) * n + Math.floor(k / n))) return false;
  return true;
}

const finite = (p: Vec3) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

/** Chyba sítě česky; null = těleso jde řezat, promítat a exportovat. */
export function meshProblem(m: TriMesh): string | null {
  const n = triangleCount(m);
  if (n > MAX_TRIANGLES) return `síť má ${n} trojúhelníků, nejvýš ${MAX_TRIANGLES} – uber dílky (segments)`;
  if (!m.points.every(finite)) return 'síť má neplatný bod';
  if (!isClosedMesh(m)) return 'těleso není uzavřené';
  return meshVolume(m) > 1 ? null : 'těleso nemá objem';
}

/** Obrácené pořadí trojúhelníků (normály na druhou stranu). */
export function flipTriangles(t: readonly number[]): number[] {
  const out = [...t];
  for (let i = 0; i + 2 < out.length; i += 3) [out[i + 1], out[i + 2]] = [at(t, i + 2), at(t, i + 1)];
  return out;
}

/** Síť s normálami ven (podle znaménka objemu). */
export const outwardMesh = (m: TriMesh): TriMesh =>
  meshVolume(m) < 0 ? { ...m, triangles: flipTriangles(m.triangles) } : m;
