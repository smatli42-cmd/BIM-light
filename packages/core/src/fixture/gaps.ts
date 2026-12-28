// Míra na osu jako dočasná kóta: od osy předmětu vlevo a vpravo k rohu, ose souseda nebo jeho kraji. Na obloukové stěně
// kóta není, přímá čára by neměřila po líci (stejně jako u otvoru a elektro prvku).
import { add, cross, mul } from '../geometry/index.ts';
import type { PieceGap } from '../temp-dims/types.ts';
import type { Model } from '../model/types.ts';
import { faceLine } from './face-line.ts';
import type { FixtureSpot } from './spot.ts';
import { axisValue, type AxisStop } from './stops.ts';

/** Číslo smí uhnout dál do místnosti (mm). */
const ROOM = 400;
const SAME = 0.5;

/** Kóty osy ve vzdálenosti `off` od líce (záporná = za stěnou). */
export function axisGaps(s: FixtureSpot, off: number): PieceGap[] {
  if (s.line.arc) return [];
  const at = s.line.at(s.t);
  const from = add(at.point, mul(at.out, off));
  const gap = (stop: AxisStop): PieceGap[] => {
    const value = axisValue(stop, s.t);
    if (value < SAME) return [];
    const dir = mul(at.right, stop.side === 'right' ? 1 : -1);
    const wall = stop.kind === 'corner' || stop.kind === 'end';
    return [
      {
        ...{ side: stop.side, value, from, to: add(from, mul(dir, value)), dir },
        other: { kind: wall ? 'wall' : 'furniture', id: stop.id },
        span: cross(dir, at.out) > 0 ? [0, ROOM] : [-ROOM, 0],
      },
    ];
  };
  return [...gap(s.stops.left), ...gap(s.stops.right)];
}

/** Tytéž kóty za stěnou, `off` od jejího druhého líce (náhled při vkládání: předmět ani volné místo nezakryjí). */
export function axisGapsBehind(m: Model, s: FixtureSpot, off: number): PieceGap[] {
  const { wall, face } = s.line;
  const back = faceLine(m, wall.id, face === 'ref' ? 'opp' : 'ref');
  const thickness = back ? Math.abs(back.depthOf(s.line.at(s.t).point)) : 0;
  return axisGaps(s, -(thickness + off));
}
