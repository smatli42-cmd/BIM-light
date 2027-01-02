// Hloubka plochy v bodě výkresu (hlášení uživatele 2026-11-30: krokve prosvítaly střechou v pohledu).
// Šikmá rovina střechy i trám mají hloubku proměnnou po výkrese – nejbližší bod celého prvku nestačí
// (rovina střechy začíná u okapu, krokev pod ní taky). Zakrývání (occlude.ts) proto porovná hloubku obou
// prvků na paprsku pohledu v daném bodě (u, z): Revit / Archicad kreslí v pohledu jen to, co je opravdu vidět.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { dot3, sub3 } from '../beam/vec3.ts';
import { atFrame, type SectionFrame, type SectionPart } from './frame.ts';

/** Hloubka za rovinou úseku v bodě výkresu (u = x, z = y). */
export type PointDepth = (p: Vec2) => number;

/** Hloubka, ve které prvek pod střechou doroste do výšky bodu (wall-roof/section.ts). */
export interface RiseDepth extends PointDepth {
  /** Výška, do které v úseku u0–u1 sahá celá tloušťka prvku: pod ní začíná všude už svým lícem. */
  readonly fullTo?: (u0: number, u1: number) => number;
}

/**
 * Rovina z = Z(půdorysný bod) viděná z pohledu: hloubka bodu roviny ve výšce z. Rovina skloněná jen napříč
 * pohledu (štít viděný z boku) hloubku z výšky neurčí → undefined (platí nejbližší bod).
 */
export function planeDepth(
  f: SectionFrame,
  part: SectionPart,
  Z: (q: Vec2) => number,
): PointDepth | undefined {
  const z = (u: number, d: number) => Z(atFrame(f, u, part.d0 + d));
  const z0 = z(0, 0);
  const bu = (z(1000, 0) - z0) / 1000;
  const bd = (z(0, 1000) - z0) / 1000;
  if (Math.abs(bd) < 1e-4) return undefined;
  return (p) => Math.max(0, (p.y - z0 - bu * p.x) / bd);
}

/** Normála stěny (Newell) – odolná i proti třem bodům v přímce. */
function normal(face: readonly Vec3[]): Vec3 {
  let x = 0;
  let y = 0;
  let z = 0;
  face.forEach((p, i) => {
    const q = face[(i + 1) % face.length] as Vec3;
    x += (p.y - q.y) * (p.z + q.z);
    y += (p.z - q.z) * (p.x + q.x);
    z += (p.x - q.x) * (p.y + q.y);
  });
  return { x, y, z };
}

interface FacePlane {
  readonly face: readonly Vec3[];
  /** Jednotková normála ven a bod roviny. */
  readonly n: Vec3;
  readonly a: Vec3;
}

/** Roviny stěn konvexního tělesa. */
export function facePlanes(faces: readonly (readonly Vec3[])[]): FacePlane[] {
  const pts = faces.flat();
  const c = pts.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y, z: s.z + p.z }), { x: 0, y: 0, z: 0 });
  const mid = { x: c.x / pts.length, y: c.y / pts.length, z: c.z / pts.length };
  return faces.flatMap((face) => {
    const a = face[0];
    if (!a || face.length < 3) return [];
    const n = normal(face);
    const len = Math.hypot(n.x, n.y, n.z);
    if (len < 1e-9) return [];
    const out = dot3(n, sub3(mid, a)) > 0 ? -1 / len : 1 / len;
    return [{ face, n: { x: n.x * out, y: n.y * out, z: n.z * out }, a }];
  });
}

/** Tolerance (mm): paprsek po hraně tělesa ho ještě zasáhne. */
const TOL = 1;

/**
 * Konvexní těleso (trám): hloubka vstupu paprsku pohledu do tělesa v bodě výkresu. Paprsek mimo těleso
 * (bod na obrysu, zaokrouhlení) → `fallback` (nejbližší bod prvku).
 */
export function convexDepth(
  f: SectionFrame,
  part: SectionPart,
  faces: readonly (readonly Vec3[])[],
  fallback: number,
): PointDepth {
  const planes = facePlanes(faces);
  const dir: Vec3 = { x: f.look.x, y: f.look.y, z: 0 };
  return (p) => {
    const o2 = atFrame(f, p.x, part.d0);
    const o: Vec3 = { x: o2.x, y: o2.y, z: p.y };
    let t0 = Number.NEGATIVE_INFINITY;
    let t1 = Number.POSITIVE_INFINITY;
    for (const { n, a } of planes) {
      const num = dot3(n, sub3(a, o)) + TOL;
      const den = dot3(n, dir);
      if (Math.abs(den) < 1e-12) {
        if (num < 0) return fallback;
      } else if (den < 0) t0 = Math.max(t0, num / den);
      else t1 = Math.min(t1, num / den);
    }
    return t0 <= t1 && Number.isFinite(t0) ? Math.max(0, t0) : fallback;
  };
}
