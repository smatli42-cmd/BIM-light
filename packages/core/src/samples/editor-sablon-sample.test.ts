// Scéna editoru šablon (PS6): tři kusy jedné šablony, materiály typu a jeden nález zkoušky rozsahů s opravou.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { flexMatrix } from '../item-template/edit/index.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-p2b-sablony PS6: scéna editor-sablon', () => {
  it('navrh-p2b-sablony PS6: tři stolky ze šablony, zkouška najde výšku 300 a navrhne 310', () => {
    const m = buildSample(findSample('editor-sablon')!, sequentialIds());
    const [t] = Object.values(m.itemTemplates);
    expect(Object.keys(m.items)).toHaveLength(3);
    const flex = flexMatrix(t!, m.profiles);
    expect(flex.tried).toBe(14);
    expect(flex.findings.map((f) => [f.title, f.fix?.label])).toEqual([
      ['Výška 300 (nejmenší)', 'Nejmenší výška 310'],
    ]);
    expect(checkIntegrity(m)).toEqual([]);
  });
});
