import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

describe('ukázkový dům: okna a dveře (etapa 4)', () => {
  it('katalog okna-dveře 7: otvory domu mají typy O1–O3 a D1–D3, francouzské okno ve 2.NP se zábradlím', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const marks = Object.values(m.windowTypes)
      .map((t) => t.mark)
      .sort();
    expect(marks).toEqual(['D1', 'D2', 'D3', 'O1', 'O2', 'O3']);
    const french = Object.values(m.windowTypes).find((t) => t.library?.itemId === 'okno-francouzske')!;
    expect(french.railing).toBe(1000);
    const upper = Object.values(m.storeys).find((s) => s.name === '2.NP')!;
    const inUpper = Object.values(m.openings).filter(
      (o) => o.fill?.typeId === french.id && o.storeyId === upper.id,
    );
    expect(inUpper).toHaveLength(1);
    // Bourané okno zůstane prázdný otvor.
    expect(
      Object.values(m.openings)
        .filter((o) => o.status === 'demolished')
        .every((o) => !o.fill),
    ).toBe(true);
  });
});
