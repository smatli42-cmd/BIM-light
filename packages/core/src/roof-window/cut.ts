// Otvory střešních oken ve vrstvách střechy (návrh střešních oken 3.2): tělesa vrstev roviny okna se
// prořežou tělesem otvoru (hranol nad rámem, ostění pod ním – body.ts). Stejná tělesa čte 3D, řez i IFC
// (roof/solids.ts roofSolidsCut). Jen výpočet.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cutByPlanes } from '../roof/holes.ts';
import type { RoofSolid } from '../roof/solids.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { coreOutline, layerCuts, roofOpeningBody, type RoofOpeningBody } from './body.ts';

/** Otvory kolmo ke střeše hostované střechou `roofId`. */
export const roofNormalOpenings = (model: Model, roofId: Id): SlabOpening[] =>
  allSlabOpenings(model).filter((o) => o.roofPlace && o.hostIds.includes(roofId));

/** Tělesa otvorů kolmo ke střeše. */
export const roofOpeningBodies = (model: Model, roofId: Id): RoofOpeningBody[] =>
  roofNormalOpenings(model, roofId).flatMap((o) => roofOpeningBody(model, o) ?? []);

/** Tělesa vrstev bez otvorů kolmo ke střeše. */
export function cutRoofWindows<T extends Pick<RoofSolid, 'bottom' | 'top' | 'plane' | 'layer'>>(
  model: Model,
  roofId: Id,
  solids: readonly T[],
): T[] {
  let out = [...solids];
  for (const b of roofOpeningBodies(model, roofId)) {
    const offsets = b.frame.offsets;
    out = out.flatMap((s) =>
      s.plane === b.place.edge ? cutByPlanes(s, layerCuts(b, offsets[s.layer + 1] ?? 0)) : [s],
    );
  }
  return out;
}

/** Půdorysné obrysy otvorů kolmo ke střeše v úrovni krokví (výměny, přerušení čar v půdorysu). */
export const roofWindowHoleList = (model: Model, roofId: Id): { opening: SlabOpening; outline: Vec2[] }[] =>
  roofNormalOpenings(model, roofId).flatMap((opening) => {
    const body = roofOpeningBody(model, opening);
    return body ? [{ opening, outline: coreOutline(body) }] : [];
  });

export const roofWindowHoles = (model: Model, roofId: Id): Vec2[][] =>
  roofOpeningBodies(model, roofId).map(coreOutline);
