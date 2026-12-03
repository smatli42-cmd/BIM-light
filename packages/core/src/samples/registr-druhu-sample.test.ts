import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { storeyItems } from '../rules/items.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka registr-druhu (kolo 5a oprav z revize)', () => {
  it('revize 06-5 / 01-10: kopie podlaží má od každého kopírovatelného druhu stejně prvků jako originál', () => {
    const sample = findSample('registr-druhu');
    expect(sample).toBeDefined();
    const m = buildSample(sample!, sequentialIds());
    const [first, copy] = Object.values(m.storeys).sort((a, b) => a.elevation - b.elevation);
    expect(copy?.name).toBe('2.NP');
    const counts = (storeyId: string) => {
      const out: Record<string, number> = {};
      for (const it of storeyItems(m, storeyId)) out[it.kind] = (out[it.kind] ?? 0) + 1;
      return out;
    };
    const a = counts(first!.id);
    expect(a).toMatchObject({
      wall: 4,
      opening: 1,
      stair: 1,
      railing: 2,
      electro: 1,
      draft: 1,
      planLevelDim: 1,
    });
    expect(a.dimension).toBe(1);
    expect(counts(copy!.id)).toEqual(a);
    for (const kind of Object.keys(a)) expect(rulesFor(kind as 'wall').home).toMatch(/storey|owner/);
    expect(checkIntegrity(m)).toEqual([]);
  });
});
