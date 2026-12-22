// Ukázka ?ukazka=docasne-koty-prvky (STAV-interier, Dočasné kóty trámu, sloupku a schodiště).
import { describe, expect, it } from 'vitest';
import { elementGaps } from '../element-dims/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka / docasne-koty-prvky', () => {
  it('dočasnou kótu má každé schodiště a každý vodorovný trám, krokev a sloupek', () => {
    const m = buildSample(findSample('docasne-koty-prvky')!, sequentialIds());
    const beams = Object.values(m.elements).filter((e) => e.category === 'beam');
    const ids = [...beams.map((b) => b.id), ...Object.keys(m.stairs)];
    expect(beams.length).toBeGreaterThanOrEqual(33);
    expect(Object.keys(m.stairs)).toHaveLength(2);
    for (const id of ids) expect(elementGaps(m, id).length, id).toBeGreaterThan(0);
  });
});
