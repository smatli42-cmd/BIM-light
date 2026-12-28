// Ukázky zařízení v podhledu (návrh podhledů P7): polohy z makety, žádná hláška kontroly a jedna řada na přesné míry.
import { describe, expect, it } from 'vitest';
import { ceilingIssues, solvedCeilings } from '../ceiling/index.ts';
import { fixtureKindOf, fixturePlace, fixtures, readRow } from '../ceiling-fixture/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample } from './build.ts';
import { CEILING_FIXTURES, CEILING_SPOTS } from './scenes-podhledy-zarizeni.ts';

describe('navrh-podhledy P7: ukázky', () => {
  it('navrh-podhledy P7: obývák z makety má dvanáct zařízení v desce podhledu a žádnou hlášku', () => {
    const m = buildSample(CEILING_FIXTURES, sequentialIds());
    const list = fixtures(m).map((x) => [fixtureKindOf(x.type), Math.round(x.at.x), Math.round(x.at.y)]);
    expect(list).toEqual([
      ...[450, 1350, 2250, 3150].map((x) => ['spot', x, 3950]),
      ...[4000, 2850, 1700].map((y) => ['spot', 6950, y]),
      ...[1450, 2350].map((x) => ['pendant', x, 2300]),
      ...[
        ['vent', 1800, 4250],
        ['access', 300, 4600],
        ['smoke', 5000, 2600],
      ],
    ]);
    expect(fixtures(m).map((x) => fixturePlace(m, x).on)).toEqual(list.map(() => 'board'));
    const row = fixtures(m).slice(0, 4);
    expect(
      readRow(
        m,
        row.map((x) => x.el.id),
      )?.spec,
    ).toMatchObject({ count: 4, edge: expect.closeTo(450, 3), spacing: expect.closeTo(900, 3) });
    expect(solvedCeilings(m).flatMap((s) => ceilingIssues(m, s))).toEqual([]);
    expect(checkIntegrity(m)).toEqual([]);
  });

  it('navrh-podhledy P7: ložnice na zkoušku řady je prázdná a má podhled 4 000 × 5 000', () => {
    const m = buildSample(CEILING_SPOTS, sequentialIds());
    expect(fixtures(m)).toEqual([]);
    expect(solvedCeilings(m).map((s) => s.bottom - s.floor)).toEqual([2600]);
  });
});
