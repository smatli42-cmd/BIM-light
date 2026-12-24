// Skříň celá nad střechou (revize 2026-12-24, RD-8): šikmina uřízne všechny její dílce, takže by nebyla
// v půdorysu, pohledu ani ve 3D. Založení takové skříně příkazy odmítnou.
import type { Model } from '../model/types.ts';
import { cabinetCut, cabinetSolids, hasVolume } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Skříň má dílce, ale žádný nezůstane pod střechou. */
export function isAboveRoof(model: Model, c: Cabinet): boolean {
  if (!c.boards.some(hasVolume) || !cabinetCut(model, c).faces.length) return false;
  return !cabinetSolids(model, c).some((s) => s.key.startsWith('board:'));
}
