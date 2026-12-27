// Hloubka kusu, který stojí zády u stěny (průchod nábytkem 3; stejně jako E6-2 u celé sestavy): při změně
// zůstanou na místě záda a posune se čelo. Volně stojící kus drží čelo.
import { cabinetBox, cabinetFrame, toPlan } from '../../cabinet/frame.ts';
import type { Id } from '../../ids/index.ts';
import { wallBehind } from '../../item/behind-face.ts';
import type { Model } from '../../model/types.ts';
import { cabinetOf, putCabinet } from './shared.ts';

/** Mezera za zády, se kterou kus ještě stojí u stěny (mm; soklová lišta, nerovná zeď). */
const AT_WALL = 30;

/** Posune kus tak, aby jeho záda zůstala tam, kde byla v modelu `before`. */
export function withBackKept(before: Model, next: Model, id: Id): Model {
  const [was, now] = [cabinetOf(before, id), cabinetOf(next, id)];
  const [a, b] = [cabinetBox(was), cabinetBox(now)];
  const by = a.y + a.dy - b.y - b.dy;
  if (Math.abs(by) < 1e-6) return next;
  return putCabinet(next, { ...now, position: toPlan(cabinetFrame(before, was), 0, by) });
}

/** Po změně hloubky: kus u stěny drží záda, volně stojící zůstane, jak je. */
export function depthFromWall(before: Model, next: Model, id: Id): Model {
  const wall = wallBehind(before, cabinetOf(before, id));
  return wall && wall.gap <= AT_WALL ? withBackKept(before, next, id) : next;
}
