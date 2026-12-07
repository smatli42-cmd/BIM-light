// Schodiště přenesené zobrazením bodů (posun, otočení, zrcadlení): zadaná čára, stopa, výjimky stupňů
// (připíchnuté hrany, vlastní obrysy a jejich kotvy) a sloupky pod podestou. Používá služba přesunu a kopie
// (transform/movers-stair.ts) i opravy kontroly kolizí (posun stopy, clash-fixes.ts).
import type { Vec2 } from '../geometry/index.ts';
import { mapZones } from './footprint.ts';
import { flipPlanMark } from './plan-mark.ts';
import type { Stair } from './types.ts';

/** Body schodiště i jeho sloupků přenesené zobrazením f; `flip` = zrcadlení (prohodí levou a pravou stranu). */
export const mapStair = (s: Stair, f: (p: Vec2) => Vec2, flip = false): Stair => ({
  ...s,
  points: s.points.map(f),
  // Stopa a připíchnuté hrany jdou se schodištěm; zrcadlení prohodí levý a pravý okraj zón.
  footprint: mapZones(s.footprint, f, flip),
  steps: Object.fromEntries(
    Object.entries(s.steps).map(([k, o]) => [
      k,
      {
        ...o,
        riserLine: o.riserLine && ([f(o.riserLine[flip ? 1 : 0]), f(o.riserLine[flip ? 0 : 1])] as const),
        // Vlastní obrys stupně (K3) jde se schodištěm; zrcadlení obrátí pořadí bodů i kotvu.
        ...(o.outline && { outline: flip ? o.outline.map(f).reverse() : o.outline.map(f) }),
        ...(o.anchor && { anchor: [f(o.anchor[flip ? 1 : 0]), f(o.anchor[flip ? 0 : 1])] as const }),
      },
    ]),
  ),
  supports: s.supports.map((x) => ({ ...x, point: f(x.point) })),
  // Úprava značky je v osách ramene – jde se schodištěm; zrcadlení převrátí stranu a úhly (E11).
  ...(s.planMark && flip && { planMark: flipPlanMark(s.planMark) }),
});

/** Schodiště posunuté v půdorysu o v (mm). */
export const shiftStair = (s: Stair, v: Vec2): Stair => mapStair(s, (p) => ({ x: p.x + v.x, y: p.y + v.y }));
