// 3D tělesa skříně: každý dílec = kvádr (konvexní hranol) v souřadnicích modelu, s materiálem dílce,
// oříznutý spodním lícem střechy nad ním (šikmina, N1b; kvádr se může rozpadnout na víc konvexních kusů).
// Klíč tělesa = id dílce, další kusy `:2`, `:3` (3D okno, později export glTF s označením dílců, kap. 3c).
import type { Model } from '../model/types.ts';
import type { StairSolid } from '../stair/solids.ts';
import { buildingUnderside, type RoofFace } from '../wall-roof/underside.ts';
import { clipBoxByRoof } from './clip.ts';
import { boardBox, boxOutline, cabinetFrame } from './frame.ts';
import { boardMaterialId } from './materials.ts';
import type { Board, Cabinet } from './types.ts';

export interface CabinetSolid extends StairSolid {
  readonly materialId: string | null;
  /** Dílec, ze kterého těleso je. */
  readonly boardId: string;
  /** Dílec je seříznutý rovinou střechy (šikmina). */
  readonly clipped: boolean;
}

/** Tělesa jednoho dílce; `roof` = spodní líc střech budovy. Celý nad střechou = []. */
export function boardSolids(
  model: Model,
  c: Cabinet,
  b: Board,
  roof: readonly RoofFace[] = [],
): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  const z0 = f.z0 + k.z;
  const r = clipBoxByRoof(boxOutline(f, k), z0, z0 + k.dz, roof);
  const materialId = boardMaterialId(c, b);
  return r.pieces.map((faces, i) => ({
    faces,
    key: i ? `board:${b.id}:${i + 1}` : `board:${b.id}`,
    boardId: b.id,
    materialId,
    clipped: r.cut,
  }));
}

/** Dílec s kladnými rozměry (jen ten má těleso). */
export const hasVolume = (b: Board) => b.length > 0 && b.width > 0 && b.thickness > 0;

/** Tělesa všech dílců skříně (dílec s nulovým rozměrem nebo celý nad střechou vynechá). */
export function cabinetSolids(model: Model, c: Cabinet): CabinetSolid[] {
  const roof = buildingUnderside(model, c.storeyId);
  return c.boards.filter(hasVolume).flatMap((b) => boardSolids(model, c, b, roof));
}
