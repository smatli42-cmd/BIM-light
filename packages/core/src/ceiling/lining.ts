// Líc střechy v místnosti s podhledem v podkroví (P10): světlá výška, započítaná plocha, malba i líce stěn končí u
// podhledu, ne až u krokví. Bez takového podhledu platí líc střechy beze změny.
import { difference, intersectPolys } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Room } from '../room/types.ts';
import { headroomFaces, roomRoofFaces, type RoomFace } from '../wall-roof/room-faces.ts';
import { atticGap, lowered } from './attic.ts';
import { sharesSpace, ownPlan } from './solve.ts';

type Faces = readonly RoomFace[];

function lined(m: Model, room: Room, faces: Faces): Faces {
  const own = Object.values(m.ceilings).filter(
    (c) => c.attic && sharesSpace(c, room) && (c.outline.kind === 'own' || c.outline.roomId === room.id),
  );
  return own.reduce<Faces>((list, c) => {
    const type = m.ceilingTypes[c.typeId];
    if (!type || !c.attic) return list;
    const gap = atticGap(c.attic, type);
    const plan = ownPlan(m, c);
    if (!plan) return list.map((f) => lowered(f, gap));
    const outer = plan.map((p) => p.outer);
    return list
      .flatMap((f) => [
        { ...lowered(f, gap), region: intersectPolys(f.region, plan) },
        { ...f, region: difference(f.region, outer) },
      ])
      .filter((f) => f.region.length);
  }, faces);
}

const memo = (of: (m: Model, r: Room) => Faces) => {
  const recent = recentModels<Faces>();
  return (m: Model, r: Room): Faces => {
    const known = recent(m);
    const key = `${r.id}|${r.storeyId}|${r.status}|${r.variant.kind}`;
    const hit = known.get(key);
    if (hit) return hit;
    const made = lined(m, r, of(m, r));
    known.set(key, made);
    return made;
  };
};

/** Šikminy nad místností (wall-roof/room-faces.ts), pod podhledem v podkroví snížené k jeho líci. */
export const linedRoofFaces = memo((m, r) => roomRoofFaces(m, r.storeyId, r.status));
/** Totéž pro světlou výšku. */
export const linedHeadroom = memo((m, r) => headroomFaces(m, r.storeyId, r.status));
