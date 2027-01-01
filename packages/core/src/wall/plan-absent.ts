// Napojení stěn v rovině řezu půdorysu (fronta R2812-5): stěna, která v ní není – koruna je níž nebo začíná
// výš –, řezanou stěnu nevyřízne. Stejné pravidlo mají výškové pásy řezu a 3D (geometry-bands.ts). Stěna, která
// sama v rovině řezu není, si nechá napojení, jak se potkávají.
import type { Absence } from '../junction/absence.ts';
import { joinedWalls } from '../junction/joined.ts';
import type { Model } from '../model/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallCutRelation } from './cut.ts';
import { bareTop, cladOver, topBeside } from './presence.ts';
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
  if (!out.length) return undefined;
  const bare = out.filter((id) => {
    const other = model.elements[id] as Wall;
    return (
      wallHeight(model, other).bottom <= level + EPS && (bareTop(model, other, wall) ?? -Infinity) > level
    );
  });
  const missing = out.filter((id) => !bare.includes(id));
  const standers = standersAt(model, wall, new Set(missing), joined);
  return absenceAt(missing, standers, level, bare, cladOver(model, missing));
}
