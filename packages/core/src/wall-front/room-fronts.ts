// Předstěny místnosti: ty, před jejichž lícem místnost leží (panel místnosti „předmětů a předstěna“).
import { roomBefore } from '../fixture/along.ts';
import { faceLine } from '../fixture/face-line.ts';
import { faceRuns } from '../fixture/run.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { allFronts, FRONT_FACE, type FrontWall } from './place.ts';

export const roomFronts = (m: Model, room: Room): FrontWall[] =>
  allFronts(m).filter((w) => {
    const line = w.storeyId === room.storeyId ? faceLine(m, w.id, FRONT_FACE) : null;
    return !!line && faceRuns(m, line).some((r) => roomBefore(m, line, r) === room.id);
  });
