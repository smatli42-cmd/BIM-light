// Vzor patky pro Editor typů (docs/maketa-zaklady.md, E4): řez středem sloupku, materiály okolí, dva stupně.
import { describe, expect, it } from 'vitest';
import { footingTypeFromLibrary, libraryFootingType } from '../footing/library.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import type { Sample } from '../samples/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { padSample, padTypeCut } from './footing-pad.ts';

const m = buildSample(findSample('zaklady-patky') as Sample, sequentialIds());
const boxes = (key: string) => {
  const ids = sequentialIds(7);
  const concrete = Object.values(m.materials).find((x) => x.name === 'Beton prostý')?.id ?? '';
  const t = footingTypeFromLibrary(libraryFootingType(key)!, () => concrete, ids);
  const s = padSample(m, t);
  const pts = padTypeCut(s).own.flatMap((p) => p.shapes.flatMap((x) => x.outer));
  return { s, xs: [...new Set(pts.map((p) => Math.round(p.x)))].sort((a, b) => a - b), pts };
};

describe('maketa-zaklady E4: vzor patky', () => {
  it('maketa-zaklady E4: řez 500 × 800 s horním lícem v nule, okolí má materiály', () => {
    const { s, xs, pts } = boxes('pad-500');
    expect(xs).toEqual([-250, 250]);
    expect([Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))]).toEqual([-800, 0]);
    expect(s.height).toBe(800);
    for (const id of Object.values(s.around)) expect(s.materials[id]).toBeDefined();
  });

  it('maketa-zaklady E4: stupňovitá patka má v řezu oba stupně', () => {
    expect(boxes('pad-900-step').xs).toEqual([-450, -250, 250, 450]);
  });
});
