// 3D tělesa pracovní desky (E4e): každý kus desky (mezi spoji) rozložený na konvexní hranoly mezi spodním
// a horním lícem (cutout/plate.ts – deska do L, výřezy dřezu a varné desky). Klíč tělesa `piece:<kus>:<část>`; hrany
// kreslí 3D jen na lomech (solidEdges), švy částí jednoho kusu nejsou vidět, spoj mezi kusy ano.
import type { Model } from '../model/types.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import { platePieces } from '../cutout/plate.ts';
import type { StairSolid } from '../stair/solids.ts';
import { p3, prism } from '../stair/prism.ts';
import { worktopGeometry } from './geometry.ts';
import type { Worktop } from './types.ts';

export interface WorktopSolid extends StairSolid {
  readonly materialId: string | null;
  /** Kus desky (1, 2… od levého konce). */
  readonly piece: number;
}

export function worktopSolids(m: Model, w: Worktop): WorktopSolid[] {
  const g = worktopGeometry(m, w);
  if (!g) return [];
  const holes = cutoutHoles(w.cutouts);
  return g.pieces.flatMap((pc) =>
    platePieces(pc.outline, holes).map((poly, i) => ({
      faces: prism(
        poly.map((p) => p3(p, g.z0)),
        poly.map((p) => p3(p, g.z1)),
      ),
      key: `piece:${pc.index}:${i + 1}`,
      materialId: w.materialId,
      piece: pc.index,
    })),
  );
}
