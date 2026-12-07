// Opravy nálezu „nejužší zabíhavý stupeň“ (etapa K1c; ČSN 73 4130 – kosý stupeň v nejužším místě ≥ 130 mm):
// v lomu podesta místo zabíhavých stupňů (stopa po zónách `stair.setFootprint › turn`, stopa z čáry
// `stair.update › corners`) a druhá metoda vyrovnání, jen když opravdu pomůže (spočítá se). Hotová volání
// příkazů registru – AI i info box z nich jen vybírají (navrh-schodiste-2 část 2.5).
import type { Model } from '../model/types.ts';
import { stairTurns } from './footprint-turn.ts';
import type { StairFix } from './fixes.ts';
import type { StairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';
import { WINDER_METHOD_NAMES, type WinderMethod } from './winders.ts';

type Geometry = (m: Model, s: Stair) => StairGeometry | string;

/** Nejužší zabíhavý stupeň; bez zabíhavých ramen −∞ (oprava se pak nenabídne). */
const least = (g: StairGeometry) => {
  const w = g.layout.runs.flatMap((r) => (r.narrowest === null ? [] : [r.narrowest]));
  return w.length ? Math.min(...w) : -Infinity;
};

/** Návrhy oprav úzkého zabíhavého stupně (min = mez sady pravidel). */
export function winderFixes(model: Model, s: Stair, min: number, geometry: Geometry): StairFix[] {
  const out: StairFix[] =
    s.footprintFrom === 'zones'
      ? stairTurns(s.footprint)
          .filter((t) => t.kind === 'winders')
          .map((t) => ({
            command: 'stair.setFootprint',
            args: { stairId: s.id, turn: t.turn, as: 'landing' },
            effect: `lom ${t.turn}: podesta místo zabíhavých stupňů`,
          }))
      : s.corners.flatMap((c, i) =>
          c === 'winders'
            ? [
                {
                  command: 'stair.update',
                  args: { stairId: s.id, corners: s.corners.map((x, j) => (j === i ? 'landing' : x)) },
                  effect: `lom ${i + 1}: podesta místo zabíhavých stupňů`,
                },
              ]
            : [],
        );
  const other: WinderMethod =
    (s.winderMethod ?? 'proportional') === 'proportional' ? 'developed' : 'proportional';
  const alt = geometry(model, { ...s, winderMethod: other });
  if (typeof alt !== 'string' && least(alt) >= min - 0.5)
    out.push({
      command: 'stair.update',
      args: { stairId: s.id, winderMethod: other },
      effect: `vyrovnat stupně ${WINDER_METHOD_NAMES[other]} (nejužší ${Math.round(least(alt))} mm)`,
    });
  return out;
}
