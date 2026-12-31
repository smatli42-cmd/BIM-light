// Zóny skladby střechy podle napojených stropů (pokyn uživatele 2026-12-01): nad vnějším koutem napojení
// má rovina střechy jen zbylé vrstvy (S02 ve vzoru Archicadu), pod ním celou skladbu (S01). Popis skladby
// v řezu podle toho ukáže jen vrstvy, které v místě jsou. Počítá se z modelu, nic se neukládá.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { planeZ, roofGeometry } from '../roof/planes.ts';
import { findRoof, roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { slabRoofJoints } from './joint.ts';
import { overCeiling, roofClips } from './roof-clip.ts';
import { joinedCeilings } from './solids.ts';
import { overhangLayerStart } from '../roof-overhang/zone.ts';

/** Index první vrstvy střechy (odspodu), která je v bodě půdorysu q roviny `plane`; 0 = celá skladba. */
export function roofLayerStart(model: Model, roofId: Id, plane: number, q: Vec2): number {
  const roof = findRoof(model, roofId);
  if (!roof) return 0;
  // Přesah střechy (roof-overhang/): za lícem zdi jen vrstvy, které do přesahu pokračují.
  const over = overhangLayerStart(model, roof, roofGeometry(model, roof), plane, q);
  if (over) return over;
  const joints = joinedCeilings(model, roofId).flatMap((s) =>
    slabRoofJoints(model, s).filter((j) => j.plane === plane && j.shared > 0),
  );
  if (!joints.length || !roofClips(model, roofId).some((c) => c.plane === plane && overCeiling(c, q)))
    return 0;
  const geo = roofGeometry(model, roof);
  const p = geo.planes.find((x) => x.edge === plane);
  if (!p) return 0;
  const D = roofLayerOffsets(roofLayers(model, roof));
  const z0 = planeZ(geo, plane, q);
  return joints.reduce((start, j) => {
    const z = z0 + (D[j.shared] ?? 0) / p.normal.z;
    return z > j.zoneZ + 1 ? Math.max(start, j.shared) : start;
  }, 0);
}
