// Tělesa tvaru šablony v modelu při libovolném umístění: předmět (item/solids.ts) i vlastní díl nábytku –
// úchytka čela, podnož, podpěra police (cabinet/custom-part.ts). Kvádr, válec a hranoly dílů jako konvexní
// tělesa, rotace, trubka a přechod jako síť; klíč `<předpona>:<díl>`, další kusy dílu `#2`…
import type { CabinetSolid } from '../cabinet/solids.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Cord, MeshPlacement } from '../mesh/index.ts';
import { prism } from '../stair/prism.ts';
import { placedFaces } from './mesh-place.ts';
import { rectRing, roundRing } from './rings.ts';
import type { ItemBox, ItemShape } from './types.ts';

export interface ShapeOwner {
  readonly key: string;
  /** Materiál podle role. */
  materialId(role: string): string | null;
  /** Id tělesa pro výběr a seskupení (díl šablony `i`). */
  boardId(role: string, i: number): string;
  /** Vlastní díl nábytku (`CabinetSolid.part`). */
  readonly part?: true;
}

export type ShapeSolid = CabinetSolid & { readonly role: string; readonly cord?: Cord };

/** Hranoly jednoho dílu v soustavě šablony. */
export function prismsOf(b: ItemBox): { a: readonly Vec3[]; b: readonly Vec3[] }[] {
  if (b.pieces) return b.pieces.map((p) => ({ a: p.a, b: p.b }));
  if (b.dx <= 0 || b.dy <= 0 || b.dz <= 0) return [];
  const ring: Vec2[] = b.round ? roundRing(b) : rectRing(b);
  return [{ a: ring.map((q) => ({ ...q, z: b.z })), b: ring.map((q) => ({ ...q, z: b.z + b.dz })) }];
}

export function shapeSolids(shape: ItemShape, place: MeshPlacement, o: ShapeOwner): ShapeSolid[] {
  return shape.boxes.flatMap((b, i): ShapeSolid[] => {
    const base = {
      boardId: o.boardId(b.role, i),
      materialId: o.materialId(b.role),
      clipped: false,
      role: b.role,
      ...(o.part && { part: o.part }),
      ...(b.inside && { inside: b.inside }),
      ...(b.cord && { cord: b.cord }),
    };
    const key = `${o.key}:${i}`;
    const local = b.mesh;
    if (local) {
      // Trojúhelníky v modelu se spočítají, až je někdo chce (řez a 3D berou síť přímo).
      let faces: Vec3[][] | null = null;
      return [
        {
          get faces() {
            return (faces ??= placedFaces(local, place));
          },
          key,
          ...base,
          mesh: { local, place },
        },
      ];
    }
    return prismsOf(b).map((p, k) => ({
      faces: prism(p.a.map(place.point), p.b.map(place.point)),
      key: k ? `${key}#${k + 1}` : key,
      ...base,
    }));
  });
}
