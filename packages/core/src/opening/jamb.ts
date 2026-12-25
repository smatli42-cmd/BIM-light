// Výřez otvorů ve vrstvách stěny v půdorysu (plán stěn Z4, rozhodnutí C): šířka otvoru je stavební otvor
// v jádru; co z vrstev zahne do ostění, počítá reveal/. Nika vyřízne jen to, co leží do hloubky od zvoleného
// líce; bez obalení.
import { boundary, frameLayers, frameNear } from '../junction/frame.ts';
import type { Gap } from '../junction/types.ts';
import type { Model } from '../model/types.ts';
import { openingReveal } from '../reveal/build.ts';
import { outside, revealGaps } from '../reveal/plan.ts';
import { wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { stationAt } from './along.ts';
import { jambHalfPlane } from './jamb-map.ts';
import { openingLevels, openingSpan } from './geometry.ts';
import type { Opening } from './types.ts';

function nicheGaps(model: Model, wall: Wall, o: Opening): Gap[] {
  const { s0, s1 } = openingSpan(o);
  const faces = wallSection(model, wall, undefined, fracAt(wall, (s0 + s1) / 2)).faces;
  const face = o.side === 'ref' ? faces.ref : faces.opp;
  const into = Math.sign((o.side === 'ref' ? faces.opp : faces.ref) - face);
  const st = stationAt(wall.path, (s0 + s1) / 2);
  const beyond = boundary(frameNear(model, wall, st.point), face + into * o.depth, {
    x: st.normal.x * into,
    y: st.normal.y * into,
  });
  return frameLayers(model, wall, fracAt(wall, (s0 + s1) / 2)).map((l) => ({
    layer: l.index,
    keep: [
      ...outside(wall, o, s0, s1),
      [jambHalfPlane(wall.path, o, s0, 1), jambHalfPlane(wall.path, o, s1, -1), beyond],
    ],
  }));
}

/**
 * Mezery ve vrstvách stěny od otvorů, které ji v rovině řezu přeruší. `level` = výška roviny řezu nad
 * ±0,000 (okno s tvarem nebo ostěním se řeže v ní; chybí nebo leží mimo otvor = střed otvoru – rovina
 * řezu zvednutá nad rovinu pohledu, STAV-rovina-rezu).
 */
export function openingGaps(model: Model, wall: Wall, openings: readonly Opening[], level?: number): Gap[] {
  return openings.flatMap((o) => {
    const r = openingReveal(model, o, wall);
    if (!r) return nicheGaps(model, wall, o);
    const lv = openingLevels(model, o, wall);
    const inside = level !== undefined && level >= lv.bottom && level <= lv.top;
    return revealGaps(r, wall, inside ? level - lv.bottom : (lv.top - lv.bottom) / 2);
  });
}
