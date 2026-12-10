// 3D tělesa skříně: každý dílec = kvádr (konvexní hranol) v souřadnicích modelu, s materiálem dílce.
// Klíč tělesa = id dílce (3D okno, později export glTF s označením dílců, návrh kap. 3c).
import type { Model } from '../model/types.ts';
import type { StairSolid } from '../stair/solids.ts';
import { p3, prism } from '../stair/prism.ts';
import { boardBox, boxOutline, cabinetFrame } from './frame.ts';
import { boardMaterialId } from './materials.ts';
import type { Board, Cabinet } from './types.ts';

export interface CabinetSolid extends StairSolid {
  readonly materialId: string | null;
  /** Dílec, ze kterého těleso je. */
  readonly boardId: string;
}

/** Těleso jednoho dílce. */
export function boardSolid(model: Model, c: Cabinet, b: Board): CabinetSolid {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  const ring = boxOutline(f, k);
  const z0 = f.z0 + k.z;
  const faces = prism(
    ring.map((p) => p3(p, z0)),
    ring.map((p) => p3(p, z0 + k.dz)),
  );
  return { faces, key: `board:${b.id}`, boardId: b.id, materialId: boardMaterialId(c, b) };
}

/** Tělesa všech dílců skříně (dílec s nulovým rozměrem vynechá). */
export const cabinetSolids = (model: Model, c: Cabinet): CabinetSolid[] =>
  c.boards.filter((b) => b.length > 0 && b.width > 0 && b.thickness > 0).map((b) => boardSolid(model, c, b));
