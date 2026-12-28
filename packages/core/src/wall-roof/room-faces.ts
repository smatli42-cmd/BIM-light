// Šikminy nad místnostmi podlaží: spodní líc střech budovy bez svislých otvorů (vikýř, komín). Jeden zdroj pro
// ořez povrchů stěn, podhled na šikmině a rovnou část podhledu (fronta-nalezu-2 DP-2).
import { difference, intersectPolys, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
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

/**
 * Líce pro světlou výšku místnosti: otvor ve střeše se vyřízne, jen kde je nad ním jiná střecha (vikýř) – tam
 * platí její líc. Nad komínem ani prostupem střecha dál výšku omezuje, ať se plocha pod šikminou nezvětší.
 */
export const headroomFaces = modelMemo(
  (storeyId: Id) => storeyId,
  (model: Model, storeyId: Id): readonly RoomFace[] => {
    const holes = Object.values(model.slabOpenings).filter((o) => !o.roofPlace);
    const all = buildingUnderside(model, storeyId);
    return all.map(({ roofId, polygon, a, b, c }) => {
      const above = all.filter((f) => f.roofId !== roofId).map((f) => ({ outer: f.polygon, holes: [] }));
      const cut = holes
        .filter((o) => o.hostIds.includes(roofId))
        .flatMap((o) => above.flatMap((f) => intersectPolys(planePolygon(o.outline), [f])))
        .map((p) => p.outer);
      const base = [{ outer: polygon, holes: [] }];
      return { roofId, a, b, c, region: cut.length ? difference(planePolygon(polygon), cut) : base };
    });
  },
);
