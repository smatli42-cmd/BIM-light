// Rozměry stěny pro popisku (docs/navrh-editor-popisek.md P4/1): počítají se zkratkou bez výměr, musí být stejné.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { allWalls } from '../wall/queries.ts';
import { wallQuantities } from './quantities.ts';

const P = 'navrh-editor-popisek P4/1';

describe(`${P}: údaje stěny v popisce`, () => {
  it(`${P}: tloušťka, délka a výška = výkaz stěn u všech stěn domu s podkrovím`, () => {
    const m = buildSample(findSample('dum-podkrovi') as Sample, sequentialIds());
    const walls = allWalls(m);
    expect(walls.length).toBeGreaterThan(20);
    for (const w of walls) {
      const q = wallQuantities(m, w, 0);
      const thickness = q.layers.reduce((s, l) => s + Math.abs(l.span.to - l.span.from), 0);
      const v = labelValues(m, 'wall', w.id);
      expect([v?.['thickness'], v?.['length'], v?.['height'], v?.['netArea']]).toEqual([
        thickness,
        q.length,
        q.height,
        q.netArea,
      ]);
    }
  });
});
