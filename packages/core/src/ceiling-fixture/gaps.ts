// Poloha jednoho zařízení: odstupy osy od stěn místnosti (Zleva, Zprava, Shora, Zdola) a osa úrovně nad ním.
import type { LevelGaps, LevelSide } from '../ceiling/level-box.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Fixture } from './place.ts';
import { areaOver, reach } from './row.ts';

const DIR: Readonly<Record<LevelSide, Vec2>> = {
  ...{ left: { x: -1, y: 0 }, right: { x: 1, y: 0 } },
  ...{ top: { x: 0, y: 1 }, bottom: { x: 0, y: -1 } },
};
const SIDES: readonly LevelSide[] = ['left', 'right', 'top', 'bottom'];

/** Odstupy osy od stěn; mimo místnost od kraje podhledu, mimo podhled null. */
export function fixtureGaps(m: Model, x: Fixture): LevelGaps | null {
  const { area, room } = areaOver(m, x.el, x.at);
  const within = room.length ? room : area;
  if (!within.length) return null;
  const [left = 0, right = 0, top = 0, bottom = 0] = SIDES.map((s) => reach(within, x.at, DIR[s]));
  return { left, right, top, bottom };
}

/** Bod posunutý na zadaný odstup od jedné stěny. */
export function movedTo(at: Vec2, gaps: LevelGaps, side: LevelSide, value: number): Vec2 {
  const by = gaps[side] - value;
  return { x: at.x + DIR[side].x * by, y: at.y + DIR[side].y * by };
}

/** Střed úrovně nad zařízením v obou směrech. */
export function onAxis(m: Model, x: Fixture): Vec2 {
  const { area } = areaOver(m, x.el, x.at);
  const to = (s: LevelSide) => reach(area, x.at, DIR[s]);
  return { x: x.at.x + (to('right') - to('left')) / 2, y: x.at.y + (to('top') - to('bottom')) / 2 };
}
