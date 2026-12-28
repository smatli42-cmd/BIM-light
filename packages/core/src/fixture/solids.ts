// Tělesa kolem předmětu pro kontrolu: stěny, dílce skříní a tělesa ostatních předmětů jako konvexní obrysy s výškou.
import { boardBox, boxOutline, cabinetFrame } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { typeFunction } from '../item/functions.ts';
import { itemFrame, itemOutline, itemShape, itemToPlan } from '../item/frame.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { boxOfPts, hull, wallPlan, type Box2 } from '../stair/clash-geom.ts';
import { allWalls } from '../wall/queries.ts';
import { isShower } from './kind.ts';
import { isMain } from './main.ts';

export interface Solid {
  readonly id: Id;
  readonly wall: boolean;
  /** Volná plocha sprchového koutu: jiný předmět v ní vadí, kdo jí projde, ne. */
  readonly zone?: true;
  readonly ring: readonly Vec2[];
  readonly box: Box2;
  readonly z0: number;
  readonly z1: number;
}

const solid = (id: Id, ring: readonly Vec2[], z0: number, z1: number, wall = false): Solid => ({
  ...{ id, wall, ring, box: boxOfPts(ring), z0, z1 },
});

/** Tělesa předmětu (obálka každého dílu). */
export function itemBodies(m: Model, it: Item): Solid[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  return s.boxes.map((b) => {
    const [x1, y1] = [b.x + b.dx, b.y + b.dy];
    const ring = [
      itemToPlan(f, b.x, b.y),
      itemToPlan(f, x1, b.y),
      itemToPlan(f, x1, y1),
      itemToPlan(f, b.x, y1),
    ];
    return solid(it.id, hull(ring), f.z0 + b.z, f.z0 + b.z + b.dz);
  });
}

/** Plocha sprchy jako jedno těleso do výšky zástěny. */
export function showerZone(m: Model, it: Item): Solid[] {
  const s = isShower(m, it) && itemShape(m, it);
  if (!s) return [];
  const { z0 } = itemFrame(m, it, s.width);
  return [{ ...solid(it.id, hull(itemOutline(m, it)), z0, z0 + Number(it.params['height'])), zone: true }];
}

/** Doplňky, štafáž a el. přístroje místo nezabírají; spotřebič v přihrádce zastupuje jeho skříň. */
const takesRoom = (m: Model, it: Item): boolean => {
  const f = typeFunction(m.itemTypes?.[it.typeId]);
  return isMain(it) && !slotOf(it) && f !== 'accessory' && f !== 'electrical' && f !== 'hardware';
};

const wallSolids = modelMemo(
  (storeyId: Id) => storeyId,
  (model, storeyId: Id): Solid[] => {
    // Stěna i přes dveře: obrys se u otvoru dělí na kusy a dveře hlídá doors.ts zvlášť.
    const m = { ...model, openings: {} };
    return allWalls(m)
      .filter((w) => w.storeyId === storeyId && isMain(w))
      .map((w) => {
        const p = wallPlan(m, w);
        return solid(w.id, p.outline, p.bottom, p.top, true);
      });
  },
);

const furnitureSolids = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Solid[] => [
    ...Object.values(m.cabinets ?? {})
      .filter((c) => c.storeyId === storeyId && isMain(c))
      .flatMap((c) => {
        const f = cabinetFrame(m, c);
        return c.boards.map((b) => {
          const k = boardBox(b);
          return solid(c.id, hull(boxOutline(f, k)), f.z0 + k.z, f.z0 + k.z + k.dz);
        });
      }),
    ...Object.values(m.items ?? {})
      .filter((it) => it.storeyId === storeyId && takesRoom(m, it))
      .flatMap((it) => [...itemBodies(m, it), ...showerZone(m, it)]),
  ],
);

/** Vše, co na podlaží zabírá místo, kromě kusů `skip`. */
export const solidsAround = (m: Model, storeyId: Id, skip: ReadonlySet<Id>): Solid[] => [
  ...wallSolids(m, storeyId),
  ...furnitureSolids(m, storeyId).filter((s) => !skip.has(s.id)),
];
