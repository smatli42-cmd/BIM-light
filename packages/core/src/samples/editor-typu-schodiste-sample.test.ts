import { describe, expect, it } from 'vitest';
import { dormerTypeUsage } from '../dormer/dormer-type.ts';
import { sequentialIds } from '../ids/index.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairTypeUsage } from '../stair/library.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa-editor-typu-ostatni 2.6, 2.7 / ukázka editor-typu-schodiste';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-schodiste') as Sample, sequentialIds());
  const used = (list: Record<string, { id: string; mark: string }>, n: (id: string) => number) =>
    Object.fromEntries(Object.values(list).map((t) => [t.mark, n(t.id)]));

  it(`${P}: typy schodišť a vikýřů ze seznamů makety, použité i nepoužité`, () => {
    expect(Object.keys(m.stairTypes)).toHaveLength(5);
    const stairs = used(m.stairTypes, (id) => stairTypeUsage(m, id));
    expect(stairs).toEqual({ SCH1: 2, SCH2: 0, SCH3: 1, SCH4: 1, SCH5: 1 });
    expect(used(m.dormerTypes, (id) => dormerTypeUsage(m, id))).toEqual({ VK1: 2, VK2: 0 });
  });

  it(`${P}: deska s obkladem dosedne na nosné desky 120 pod podlahou dole i nahoře`, () => {
    const id = Object.values(m.stairTypes).find((t) => t.mark === 'SCH1')?.id;
    for (const s of allStairs(m).filter((x) => x.typeId === id)) {
      const g = stairGeometry(m, s);
      expect(typeof g === 'string' ? g : [g.floors.foot?.depth, g.floors.head?.depth]).toEqual([120, 120]);
    }
  });
});
