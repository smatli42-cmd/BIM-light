// Společný základ skutečných tvarů dílců a kování (šatní tyč, duté profily, vlysy s profilem, úchytky, kolečka;
// STAV-nabytek-atyp „Skutečné tvary“): průřezy jsou v shape-section.ts, tady tažení mezi
// dvěma rovinami a řada souhlasných obrysů (soustružený tvar). Všechno jsou konvexní kusy, takže je stejně
// berou řez, pohled, 3D, IFC i ořez šikminou.
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { outward, prism } from '../stair/prism.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { clipSolidByRoof } from './clip-solid.ts';
import { boxOutline, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { circle } from './shape-section.ts';
import type { CabinetSolid } from './solids.ts';

/** Konvexní kus: souhlasné obrysy za sebou (2 = hranol nebo komolý kužel, víc = soustružený tvar). */
export type Loft = readonly (readonly Vec3[])[];
export type Faces = Vec3[][];

/** Průřez tažený mezi začátkem a koncem; `to` = bod průřezu na začátku (0) a na konci (1). */
export const extrudeSection = (s: PlanePolygon, to: (q: Vec2, end: 0 | 1) => Vec3): Loft[] =>
  platePieces([s]).map((ring) => [ring.map((q) => to(q, 0)), ring.map((q) => to(q, 1))]);

/** Stěny konvexního kusu: víka na koncích a pás mezi sousedními obrysy. */
export function loftFaces(l: Loft): Faces {
  const sides = l.slice(1).flatMap((b, k) => {
    const a = l[k] as readonly Vec3[];
    const n = a.length;
    return a.map((p, i) => [p, a[(i + 1) % n] as Vec3, b[(i + 1) % n] as Vec3, b[i] as Vec3]);
  });
  return outward([[...(l[0] as readonly Vec3[])], [...(l.at(-1) as readonly Vec3[])], ...sides]);
}

/** Kvádr lokální soustavy skříně jako kus tvaru. */
export function boxLoft(k: LocalBox): Loft {
  const ring = (z: number): Vec3[] => [
    { x: k.x, y: k.y, z },
    { x: k.x + k.dx, y: k.y, z },
    { x: k.x + k.dx, y: k.y + k.dy, z },
    { x: k.x, y: k.y + k.dy, z },
  ];
  return [ring(k.z), ring(k.z + k.dz)];
}

/** Stěny kvádru dílce v modelu (zjednodušené těleso). */
export function boxFaces(f: CabinetFrame, k: LocalBox): Faces {
  const at = (dz: number) => boxOutline(f, k).map((q) => ({ ...q, z: f.z0 + k.z + dz }));
  return prism(at(0), at(k.dz));
}

/** Soustružený konvexní tvar: [poloha po ose, poloměr]…; `at` = bod kruhu v dané poloze po ose. */
export const lathe = (
  steps: readonly (readonly [number, number])[],
  at: (q: Vec2, along: number) => Vec3,
): Loft => {
  const n = circle(0, 0, Math.max(...steps.map(([, r]) => r))).length;
  const unit = Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
  return steps.map(([a, r]) => unit.map((t) => at({ x: r * Math.cos(t), y: r * Math.sin(t) }, a)));
};

/** Pojmenovaná část tvaru: kusy, které se kreslí jedním obrysem. */
export interface ShapePart {
  readonly part: string;
  readonly lofts: readonly Loft[];
}

export interface PartOwner {
  /** Klíč výběru (`rail:…`, `handle:…`, `fit:…`). */
  readonly id: string;
  readonly materialId: string | null;
  readonly roof: readonly RoofFace[];
}

/** Tělesa částí v modelu, seříznutá šikminou; klíč `<id>/<část><pořadí>`, další kusy `#2`… */
export function partSolids(f: CabinetFrame, parts: readonly ShapePart[], o: PartOwner): CabinetSolid[] {
  const at = (p: Vec3): Vec3 => ({ ...toPlan(f, p.x, p.y), z: f.z0 + p.z });
  return parts.flatMap(({ part, lofts }, i) => {
    const whole = `${o.id}/${part}${i}`;
    const cuts = lofts.map((l) => clipSolidByRoof(loftFaces(l.map((r) => r.map(at))), o.roof));
    const clipped = cuts.some((x) => x.cut);
    return cuts
      .flatMap((x) => x.pieces)
      .map((faces, k) => ({
        ...{ faces, key: k ? `${whole}#${k + 1}` : whole, boardId: o.id },
        ...{ materialId: o.materialId, clipped, whole },
      }));
  });
}
