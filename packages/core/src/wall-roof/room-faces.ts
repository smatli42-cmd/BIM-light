// Šikminy nad místnostmi podlaží: spodní líc střech budovy bez svislých otvorů (vikýř, komín). Jeden zdroj pro
// ořez povrchů stěn, podhled na šikmině a rovnou část podhledu (fronta-nalezu-2 DP-2).
import { difference, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { buildingUnderside, type ZPlane } from './underside.ts';

export interface RoomFace extends ZPlane {
  readonly roofId: Id;
  readonly region: readonly PlanePolygon[];
}

export const roomRoofFaces = modelMemo(
  (storeyId: Id) => storeyId,
  (model: Model, storeyId: Id): readonly RoomFace[] => {
    const holes = Object.values(model.slabOpenings).filter((o) => !o.roofPlace);
    return buildingUnderside(model, storeyId).map(({ roofId, polygon, a, b, c }) => {
      const cut = holes.filter((o) => o.hostIds.includes(roofId)).map((o) => o.outline);
      const base = [{ outer: polygon, holes: [] }];
      return { roofId, a, b, c, region: cut.length ? difference(planePolygon(polygon), cut) : base };
    });
  },
);
