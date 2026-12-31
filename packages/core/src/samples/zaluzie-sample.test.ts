import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { facadeWindows, shadingDetail, type ShadingDetail } from '../window/index.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'návrh venkovních žaluzií / ukázka zaluzie';

describe(P, () => {
  const m = buildSample(findSample('zaluzie') as Sample, sequentialIds());
  const boxes = Object.values(m.openings).flatMap((o) => shadingDetail(m, o) ?? []);
  const of = (mount: string) => boxes.filter((d: ShadingDetail) => d.box.mount === mount).map((d) => d.box);

  it(`${P}: jih má šest žaluzií za obkladem (kastlík 250), vedle je jedna pod omítkou; všechny se vejdou`, () => {
    expect(of('cladding').map((b) => b.height)).toEqual(Array(6).fill(250));
    expect(of('plaster').map((b) => [b.values.kind, b.values.drawn])).toEqual([['C-80', 50]]);
    expect(boxes.flatMap((d) => d.box.problems)).toEqual([]);
  });

  it(`${P}: severní fasáda čeká na vyzkoušení – čtyři okna bez stínění`, () => {
    const bare = Object.values(m.openings).filter((o) => !o.fill?.shading);
    const sizes = bare.map((o) => facadeWindows(m, o.id).ids.length).sort();
    expect(sizes.filter((n) => n === 4)).toHaveLength(4);
  });

  it(`${P}: model je celistvý`, () => {
    expect(checkIntegrity(m)).toEqual([]);
  });
});
