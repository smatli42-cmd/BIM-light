// Ukázka kazet, lamel a akustické desky (návrh podhledů P9) a převedená kuchyň ukázkového domu.
import { describe, expect, it } from 'vitest';
import { ceilingIssues, ceilingSummary, solvedCeilings } from '../ceiling/index.ts';
import { fixtures, fixtureTile } from '../ceiling-fixture/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample } from './build.ts';
import { HOUSE } from './house.ts';
import { CEILING_TILES } from './scenes-podhledy-kazety.ts';

const P = 'navrh-podhledy P9';

describe(`${P}: ukázky`, () => {
  it(`${P} / 1: kancelář má 12 × 9 kazet s kraji 400 mm, bodovky na jejich středech a kontrola mlčí`, () => {
    const m = buildSample(CEILING_TILES, sequentialIds());
    const list = solvedCeilings(m);
    expect(list.map((s) => s.type.mark)).toEqual(['PO5', 'PO7', 'PO6']);
    const [first] = list;
    const tiles = first && ceilingSummary(m, first).levels[0]?.tiles;
    expect(tiles).toMatchObject({ columns: 12, rows: 9, whole: 84, cut: 24 });
    expect(fixtures(m)).toHaveLength(4);
    for (const x of fixtures(m)) {
      const at = fixtureTile(m, x);
      expect([at?.x, at?.y]).toEqual([expect.closeTo(x.at.x, 3), expect.closeTo(x.at.y, 3)]);
    }
    expect(list.flatMap((s) => ceilingIssues(m, s))).toEqual([]);
    // Legenda se třemi skladbami se vejde na A2 v měřítku 1 : 50 (dlouhý řádek list hnal na A0).
    expect(Object.values(m.sheets).map((s) => s.format.key)).toEqual(['A2']);
    expect(checkIntegrity(m)).toEqual([]);
  });

  it(`${P} / 6: kuchyň ukázkového domu má podhled PO5 a vymalovaný strop místo kazetového povrchu`, () => {
    const m = buildSample(HOUSE, sequentialIds());
    const kitchen = Object.values(m.rooms).find((r) => r.name === 'Kuchyně');
    const s = solvedCeilings(m).find((x) => x.room?.id === kitchen?.id);
    expect(s?.type.mark).toBe('PO5');
    expect(s && ceilingSummary(m, s).clearHeight).toBe(2450);
    expect(kitchen?.coverings?.ceiling).toBe('cov-paint-white');
    expect(Object.values(m.rooms).filter((r) => r.coverings?.ceiling?.includes('grid'))).toEqual([]);
    // Pod stropem 2 590 se kazety (120 mm) s výškou 2 500 nepotkají: rošt se vejde, výšku kontrola po právu připomene.
    expect(
      solvedCeilings(m)
        .flatMap((x) => ceilingIssues(m, x))
        .map((i) => i.kind),
    ).toEqual(['low']);
  });
});
