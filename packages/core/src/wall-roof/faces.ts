// Líc střechy, ke kterému dojde vršek připojené stěny (střechy S3): spodní líc střechy, u obvodové stěny
// pod hranou spodní líc první vrstvy, která jde do přesahu (napojení vrstev – roof-overhang/walls.ts).
import type { Model } from '../model/types.ts';
import { findRoof } from '../roof/queries.ts';
import type { Wall } from '../wall/types.ts';
import { roofWallJunction } from '../roof-overhang/walls.ts';
import { roofLayerUnderside, roofUndersideForWalls, type RoofFace } from './underside.ts';

/** Plochy líce střechy, ke které je stěna připojená (bez vazby null). */
export function wallRoofFaces(model: Model, wall: Wall): RoofFace[] | null {
  if (!wall.roofAttach) return null;
  const roof = findRoof(model, wall.roofAttach.roofId);
  if (!roof) return [];
  const j = roofWallJunction(model, roof);
  return j?.walls.has(wall.id)
    ? roofLayerUnderside(model, roof, j.first)
    : roofUndersideForWalls(model, roof);
}
