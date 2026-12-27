// Podhled pod šikminou: plocha, nad kterou se vejde (střecha je výš než jeho spodní líc).
import { difference, intersectPolys, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import { roomRoofFaces } from '../wall-roof/room-faces.ts';

/** Část plochy, nad kterou je šikmina výš než podhled (jinde by ležel nad střechou). */
export function underRoof(m: Model, storeyId: Id, polys: readonly PlanePolygon[], z: number): PlanePolygon[] {
  return roomRoofFaces(m, storeyId).reduce<PlanePolygon[]>(
    (left, f) => {
      const under = left.length ? intersectPolys(left, f.region) : [];
      if (!under.length) return left;
      const free = aboveLevel(under, f, z);
      const low = difference(
        under,
        free.map((p) => p.outer),
      );
      return low.length
        ? difference(
            left,
            low.map((p) => p.outer),
          )
        : left;
    },
    [...polys],
  );
}
