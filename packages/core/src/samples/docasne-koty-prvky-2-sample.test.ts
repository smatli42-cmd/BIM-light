// Ukázka ?ukazka=docasne-koty-prvky-2 (STAV-interier, Dočasné kóty dalších prvků).
import { describe, expect, it } from 'vitest';
import { elementGaps } from '../element-dims/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka / docasne-koty-prvky-2', () => {
  it('dočasnou kótu má každá vpusť, elektro prvek, střešní okno, vikýř i volné zábradlí', () => {
    const m = buildSample(findSample('docasne-koty-prvky-2')!, sequentialIds());
    const windows = Object.values(m.slabOpenings).filter((o) => o.roofPlace);
    const kinds: [string, string[], number][] = [
      ['vpusť', Object.keys(m.drains), 2],
      ['elektro', Object.keys(m.electroElements), 4],
      ['okno', windows.map((o) => o.id), 2],
      ['vikýř', Object.keys(m.dormers), 1],
      ['zábradlí', Object.keys(m.railings), 1],
    ];
    for (const [name, ids, count] of kinds) {
      expect(ids, name).toHaveLength(count);
      for (const id of ids) expect(elementGaps(m, id).length, name).toBeGreaterThan(1);
    }
  });
});
