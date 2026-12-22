// Co stojí kolem sestavy na podlaze (navrh-nozky S8, S9, S12): stěna nebo další kus u konce řady, za zády, a
// zda řada stojí v místnosti (stěna je na všechny čtyři strany) – samostatný ostrůvek od linky, kolem které
// zatím stěny nejsou, se jinak poznat nedá.
import { boxOutline, cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import { segmentCuts, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls } from '../wall/queries.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';

/** Kus do této výšky nad podlahou sokl zakrývá (výš je horní skříňka). */
const FLOOR_LEVEL = 50;
const FAR = 50_000;

const wallRings = modelMemo(
  (storeyId: Id) => storeyId,
  (m: Model, storeyId: Id): Vec2[][] =>
    allWalls(m)
      .filter((w) => w.storeyId === storeyId)
      .map((w) => wallFootprint(m, w)),
);

/** Kusy na podlaze (bez společných dílů): id a obrys v půdorysu. */
const pieceRings = modelMemo(
  (storeyId: Id) => storeyId,
  (m: Model, storeyId: Id) =>
    Object.values(m.cabinets ?? {})
      .filter((c) => c.storeyId === storeyId && !c.shared && c.elevation < FLOOR_LEVEL)
      .map((c) => ({ id: c.id, ring: boxOutline(cabinetFrame(m, c), cabinetBox(c)) })),
);

export const wallAt = (m: Model, storeyId: Id, p: Vec2): boolean =>
  wallRings(m, storeyId).some((r) => pointInPolygon(p, r));

/** Stěna nebo kus mimo `own` v bodě `p`. */
export const takenAt = (m: Model, storeyId: Id, p: Vec2, own: ReadonlySet<Id>): boolean =>
  wallAt(m, storeyId, p) || pieceRings(m, storeyId).some((x) => !own.has(x.id) && pointInPolygon(p, x.ring));

/** Je z bodu `p` ve směrech `dirs` všude vidět stěna? */
export const walledIn = (m: Model, storeyId: Id, p: Vec2, dirs: readonly Vec2[]): boolean =>
  dirs.every((d) => {
    const q = { x: p.x + d.x * FAR, y: p.y + d.y * FAR };
    return wallRings(m, storeyId).some((r) => segmentCuts(p, q, r).length > 0);
  });
