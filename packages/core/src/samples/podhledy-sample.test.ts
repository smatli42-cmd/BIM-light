// Ukázky podhledů: byt podle makety (obývací pokoj 7,2 × 5,0 m pod stropem 2 800) rovné podhledy, úrovně a tvary hran.
import { describe, expect, it } from 'vitest';
import { ceilingIssues, ceilingSummary, roomHeights, solvedCeilings, tablesUnder } from '../ceiling/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roomInfo } from '../room/index.ts';
import { buildSample } from './build.ts';
import { CEILING_EDGES, CEILING_ISLAND } from './scenes-podhledy-hrany.ts';
import { CEILING_VIEW } from './scenes-podhledy-strop.ts';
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

  it('navrh-podhledy P4: obývák z makety má 21,30 m LED, záclonový kaslík 7,20 m a čela a kaslíky 7,66 m²', () => {
    const m = buildSample(CEILING_EDGES, sequentialIds());
    const s = solvedCeilings(m)[0]!;
    const sum = ceilingSummary(m, s);
    expect(sum.levels.map((l) => Number((l.area / 1e6).toFixed(2)))).toEqual([18.84, 8.7, 5.4, 1.62]);
    expect(sum.ledLength / 1000).toBeCloseTo(21.3, 2);
    expect(sum.faceArea / 1e6).toBeCloseTo(7.66, 2);
    const curtain = sum.wallEdges.filter((e) => e.type.kind === 'curtain');
    expect(curtain.map((e) => [e.facing, e.windows, Math.round(e.length)])).toEqual([['jižní', true, 7200]]);
    expect(sum.issues.map((i) => i.message)).toEqual([]);
  });

  it('navrh-podhledy P5: obývák z předlohy má tytéž míry jako ručně stavěný a pohled na strop vznikl sám', () => {
    const m = buildSample(CEILING_VIEW, sequentialIds());
    const living = solvedCeilings(m)
      .map((s) => ceilingSummary(m, s))
      .find((x) => x.levels.length > 1)!;
    expect(living.levels.map((l) => Number((l.area / 1e6).toFixed(2)))).toEqual([18.84, 8.7, 5.4, 1.62]);
    expect(living.ledLength / 1000).toBeCloseTo(21.3, 2);
    expect(
      Object.values(m.views)
        .filter((v) => v.kind === 'ceiling')
        .map((v) => v.name),
    ).toEqual(['Podhledy 1.NP']);
    expect(
      solvedCeilings(m)
        .flatMap((s) => ceilingIssues(m, s))
        .map((i) => i.message),
    ).toEqual([]);
  });

  it('navrh-podhledy P4: ostrůvek z náčrtu visí pod podhledem i pod holým stropem, bez hlášek', () => {
    const m = buildSample(CEILING_ISLAND, sequentialIds());
    const list = solvedCeilings(m).map((s) => ceilingSummary(m, s));
    const around = 4 * 700 + 2 * Math.PI * 250;
    // Třetí je ostrůvek přesně podle náčrtu, položený jedním příkazem.
    expect(list[2]?.levels[0]?.island).toEqual({
      ...{ width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 },
    });
    for (const x of list.slice(0, 2)) expect(Math.abs(x.ledLength - around)).toBeLessThan(10);
    expect(list.flatMap((x) => x.issues.map((i) => i.message))).toEqual([]);
    expect(list.map((x) => x.edges.find((e) => e.type.kind === 'led')?.height)).toEqual([300, 450, 200]);
    // 3D pohled zespodu: oko v místnosti pod deskou ostrůvku, míří vzhůru.
    const from = Object.values(m.views3d).find((v) => v.name === 'Ostrůvky zespodu')?.camera;
    expect(from && from.position.z < 2350 && from.target.z > from.position.z).toBe(true);
  });
});
