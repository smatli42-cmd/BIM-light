// Napojení stěn v rovině řezu půdorysu (fronta R2812-5): stěna, která v ní není – koruna je níž nebo začíná
// výš –, řezanou stěnu nevyřízne. Stejné pravidlo mají výškové pásy řezu a 3D (geometry-bands.ts). Stěna, která
// sama v rovině řezu není, si nechá napojení, jak se potkávají.
import type { Absence } from '../junction/absence.ts';
import { joinedWalls } from '../junction/joined.ts';
import type { Model } from '../model/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallCutRelation } from './cut.ts';
import { cladOver, topBeside } from './presence.ts';
import { absenceAt, standersAt } from './standing.ts';
import type { Wall } from './types.ts';

const EPS = 1;

/** Stěny napojené na `wall`, které v rovině řezu `cutPlane` (mm nad podlažím) nejsou, a co tam stojí místo nich. */
export function absentAtCut(model: Model, wall: Wall, cutPlane?: number): Absence | undefined {
  if (cutPlane === undefined || !Number.isFinite(cutPlane)) return undefined;
  const joined = joinedWalls(model, wall);
  if (!joined.length || wallCutRelation(model, wall, cutPlane) !== 'cut') return undefined;
  const level = (model.storeys[wall.storeyId]?.elevation ?? 0) + cutPlane;
  const out = joined.filter((id) => {
    const other = model.elements[id] as Wall;
    const h = wallHeight(model, other);
    return h.bottom > level + EPS || topBeside(model, other, wall) < level - EPS;
  });
  return out.length
    ? absenceAt(out, standersAt(model, wall, new Set(out), joined), level, cladOver(model, out))
    : undefined;
}
