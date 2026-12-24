// Síť trojúhelníků jako těleso dílu předmětu (navrh-3d-tvary 5.1, T1): vedle konvexních hranolů. Síť se
// počítá z měr a neukládá se (základ 4). Stejný tvar dat bere fáze B (manifold-3d: body + trojice) i import GLB.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';

export interface TriMesh {
  readonly points: readonly Vec3[];
  /** Trojice indexů bodů za sebou, zvenku proti směru hodin (normála ven). */
  readonly triangles: readonly number[];
  /**
   * Vyznačené hrany (`edge: true` v šabloně, jako maska hran v GDL): lomené čáry z indexů bodů, uzavřená končí
   * bodem, kterým začala. Kreslí se v pohledu a půdorysu; 3D z nich ukáže jen skutečné zlomy (edges-3d.ts).
   */
  readonly edges: readonly (readonly number[])[];
  /** Pořadí hran z `edges`, které 3D ukáže i na plynulém povrchu (`edge: "always"`). */
  readonly always?: readonly number[];
  /** Oblé těleso, které může zakrývat samo sebe: pohled a půdorys kreslí jeho obrys i uvnitř siluety (fold-lines.ts). */
  readonly folds?: true;
  /** Švy na povrchu (STAV-tvary-3d L): lomené čáry mimo body sítě, kreslí se v pohledu, půdorysu i ve 3D. */
  readonly seams?: readonly (readonly Vec3[])[];
}

/** Nejvýš trojúhelníků jednoho kusu (navrh-3d-tvary 8, bod 11). */
export const MAX_TRIANGLES = 20_000;

/** Výchozí počet dílků celého kruhu rotace a trubky a rozsah. */
export const ROUND_SEGMENTS = 48;
export const ROUND_SEGMENTS_RANGE = [8, 128] as const;

export const triangleCount = (m: TriMesh): number => m.triangles.length / 3;

/**
 * Pohled na síť: rovina kresby (vpravo, nahoru) a hloubka od pozorovatele. Plocha natočená k pozorovateli je
 * v rovině kresby proti směru hodin (řez: u, z; půdorys: x, y s hloubkou −z).
 */
export interface MeshView {
  readonly flat: (p: Vec3) => Vec2;
  readonly depth: (p: Vec3) => number;
}

/** Vrstva hloubky, která se kreslí (rovina řezu … hloubka pohledu); chybí = celé těleso. */
export interface DepthRange {
  readonly near: number;
  readonly far: number;
}
export const FULL_DEPTH: DepthRange = { near: -Infinity, far: Infinity };

/** Prvek pole (index mimo rozsah = chyba programu). */
export const at = <T>(a: ArrayLike<T>, i: number): T => a[i] as T;

/** Projde trojúhelníky (indexy bodů a, b, c). */
export function eachTriangle(m: TriMesh, fn: (a: number, b: number, c: number) => void): void {
  for (let i = 0; i + 2 < m.triangles.length; i += 3)
    fn(at(m.triangles, i), at(m.triangles, i + 1), at(m.triangles, i + 2));
}
