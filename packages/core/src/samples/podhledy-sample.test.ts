// Ukázky podhledů: byt podle makety (obývací pokoj 7,2 × 5,0 m pod stropem 2 800) a tři rovné podhledy.
import { describe, expect, it } from 'vitest';
import { ceilingIssues, ceilingSummary, roomHeights, solvedCeilings, tablesUnder } from '../ceiling/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roomInfo } from '../room/index.ts';
import { buildSample } from './build.ts';
import { CEILING_BARE, CEILING_LEVELS, CEILINGS } from './scenes-podhledy.ts';

const rooms = (m: Model) =>
  Object.values(m.rooms).map((r) => [
    r.number,
    roomInfo(m, r).area / 1e6,
    roomHeights(m, r).structure,
    roomHeights(m, r).clear,
  ]);

describe('navrh-podhledy P1, P2: ukázky', () => {
  it('navrh-podhledy P2: byt před podhledem má výšku ke spodnímu líci stropu', () => {
    const m = buildSample(CEILING_BARE, sequentialIds());
    expect(rooms(m)).toEqual([
      ['1.01', expect.closeTo(6.955, 2), 2800, 2800],
      ['1.02', expect.closeTo(36, 6), 2800, 2800],
      ['1.03', expect.closeTo(5.72, 2), 2800, 2800],
    ]);
  });

  it('navrh-podhledy P1: hotová ukázka má tři podhledy bez hlášek kontroly', () => {
    const m = buildSample(CEILINGS, sequentialIds());
    const list = solvedCeilings(m);
    expect(list.map((s) => [s.type.mark, ceilingSummary(m, s).level])).toEqual([
      ['PO1', '+2,650'],
      ['PO2', '+2,500'],
      ['PO1', '+2,400'],
    ]);
    expect(rooms(m).map((r) => r[3])).toEqual([2400, 2650, 2500]);
    expect(list.flatMap((s) => ceilingIssues(m, s)).map((i) => i.message)).toEqual([]);
  });

  it('navrh-podhledy P3: ukázka s úrovněmi má čtyři výšky, stůl pod ostrůvkem a pětinu plochy pod 2 500 mm', () => {
    const m = buildSample(CEILING_LEVELS, sequentialIds());
    const s = solvedCeilings(m)[0]!;
    const sum = ceilingSummary(m, s);
    expect(sum.levels.map((l) => [l.name, l.level, Number((l.area / 1e6).toFixed(2))])).toEqual([
      ['Základní', '+2,650', 20.08],
      ['Pás po obvodu', '+2,500', 8.9],
      ['Nad linkou', '+2,400', 5.4],
      ['Nad stolem', '+2,400', 1.62],
    ]);
    expect(Math.round((sum.room?.lowShare ?? 0) * 100)).toBe(20);
    expect(tablesUnder(m, s).map((t) => t.box)).toEqual([{ x0: 1000, y0: 1850, x1: 2800, y1: 2750 }]);
    expect(sum.issues.map((i) => i.message)).toEqual([]);
  });
});
