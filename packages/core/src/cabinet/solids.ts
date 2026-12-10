// 3D tělesa skříně: každý dílec = kvádr (konvexní hranol) v souřadnicích modelu, s materiálem dílce,
// oříznutý spodním lícem střechy nad ním (šikmina, N1b). Klíč tělesa = id dílce (3D okno, později export
// glTF s označením dílců, návrh kap. 3c).
import type { Model } from '../model/types.ts';
import type { StairSolid } from '../stair/solids.ts';
import { p3, prism } from '../stair/prism.ts';
import { clipByRoof, roofFacesOver } from './clip.ts';
import { boardBox, boxOutline, cabinetBox, cabinetFrame } from './frame.ts';
import { boardMaterialId } from './materials.ts';
import type { Board, Cabinet } from './types.ts';
import type { ZPlane } from '../wall-roof/underside.ts';

export interface CabinetSolid extends StairSolid {
  readonly materialId: string | null;
  /** Dílec, ze kterého těleso je. */
  readonly boardId: string;
  /** Těleso je seříznuté rovinou střechy (šikmina). */
  readonly clipped: boolean;
}

/** Těleso jednoho dílce; `roof` = roviny spodního líce střechy nad skříní. Celý nad střechou = null. */
export function boardSolid(
  model: Model,
  c: Cabinet,
  b: Board,
  roof: readonly ZPlane[] = [],
): CabinetSolid | null {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  const ring = boxOutline(f, k);
  const z0 = f.z0 + k.z;
  const box = prism(
    ring.map((p) => p3(p, z0)),
    ring.map((p) => p3(p, z0 + k.dz)),
  );
  const cut = clipByRoof(box, roof);
  if (!cut) return null;
  return {
    faces: cut.faces,
    key: `board:${b.id}`,
    boardId: b.id,
    materialId: boardMaterialId(c, b),
    clipped: cut.cut,
  };
}

/** Roviny střechy nad půdorysem skříně (stejné pro všechny dílce). */
export const cabinetRoof = (model: Model, c: Cabinet): ZPlane[] =>
  roofFacesOver(model, c.storeyId, boxOutline(cabinetFrame(model, c), cabinetBox(c)));

/** Tělesa všech dílců skříně (dílec s nulovým rozměrem nebo celý nad střechou vynechá). */
export function cabinetSolids(model: Model, c: Cabinet): CabinetSolid[] {
  const roof = cabinetRoof(model, c);
  return c.boards
    .filter((b) => b.length > 0 && b.width > 0 && b.thickness > 0)
    .flatMap((b) => boardSolid(model, c, b, roof) ?? []);
}
