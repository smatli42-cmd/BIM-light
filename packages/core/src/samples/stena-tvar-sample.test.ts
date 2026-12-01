import { describe, expect, it } from 'vitest';
import { checkWalls } from '../check/walls.ts';
import { sequentialIds } from '../ids/index.ts';
import { allWalls } from '../wall/queries.ts';
import { wallThicknesses } from '../wall/taper.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-steny-tvar / scéna stena-lichobeznik', () => {
  it('klín 450 → 300 s oknem, zateplená 465 → 615, zídka v T; kontrola stěn bez upozornění', () => {
    const m = buildSample(findSample('stena-lichobeznik')!, sequentialIds());
    const tapered = allWalls(m).filter((w) => w.taper);
    expect(tapered.map((w) => wallThicknesses(m, w))).toEqual([
      { start: 450, end: 300 },
      { start: 465, end: 615 },
    ]);
    expect(Object.values(m.openings)).toHaveLength(1);
    expect(checkWalls(m)).toEqual([]);
  });

  it('ukázkový dům má lichoběžníkovou zídku u terasy', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    expect(allWalls(m).some((w) => w.taper?.start !== w.taper?.end)).toBe(true);
  });

  it('scéna stena-obrys: tři stěny z obrysu, ŽB pilíř vyhraje nad zdivem; dům má záhon z obrysu', () => {
    const m = buildSample(findSample('stena-obrys')!, sequentialIds());
    expect(allWalls(m).filter((w) => w.outline)).toHaveLength(3);
    expect(Object.values(m.drafts)).toHaveLength(2);
    const dum = buildSample(findSample('dum')!, sequentialIds());
    expect(allWalls(dum).some((w) => w.outline)).toBe(true);
  });
});
