import { describe, expect, it } from 'vitest';
import { dimensionOpening } from '../dimension/opening-text.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

const openingLevels = (m: ReturnType<typeof buildSample>) =>
  Object.values(m.levelDims).filter((d) => d.ref.kind === 'opening');

describe('ČSN 01 3420 / otvory: ukázky', () => {
  it('ČSN 01 3420 / otvory: scéna koty-oken – kóty otvorů s výškou pod čarou a výškové kóty v pohledu i řezu', () => {
    const m = buildSample(findSample('koty-oken')!, sequentialIds());
    const dims = Object.values(m.dimensions).filter((d) => dimensionOpening(m, d));
    // 3 okna dole, dveře vpravo, 2 okna nahoře (kóta celé stěny), okno v oblouku.
    expect(dims).toHaveLength(7);
    expect(dims.some((d) => d.kind === 'linear' && d.arc)).toBe(true);
    // Pohled Jih: 3 okna × 2; Řez O: okno v polodrážce × 2.
    expect(openingLevels(m)).toHaveLength(8);
  });

  it('ČSN 01 3420 / otvory: ukázkový dům má kóty otvorů s výškou pod čarou a výškové kóty parapetu a nadpraží', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    expect(Object.values(m.dimensions).filter((d) => dimensionOpening(m, d)).length).toBeGreaterThan(3);
    expect(openingLevels(m).length).toBeGreaterThan(4);
  });
});
