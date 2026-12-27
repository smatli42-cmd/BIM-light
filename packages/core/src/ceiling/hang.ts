// Kam až podhled nad sebou sahá: závěsy a čelo u volného okraje končí na stropě, nebo na níž položené střeše.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { roomRoofFaces } from '../wall-roof/room-faces.ts';
import { zAt } from '../wall-roof/underside.ts';
import type { CeilingSolved } from './solve.ts';

/** Výška, ke které závěs v bodě sahá: strop, nebo níž položený spodní líc střechy. */
export function hangLevel(m: Model, s: CeilingSolved, p: Vec2): number {
  const roof = roomRoofFaces(m, s.ceiling.storeyId)
    .filter((x) => x.region.some((q) => pointInPolygon(p, q.outer)))
    .map((x) => zAt(x, p));
  return Math.min(s.structure, ...roof);
}
