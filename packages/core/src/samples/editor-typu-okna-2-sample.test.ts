import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { handOf } from '../window/index.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa-editor-typu / ukázka editor-typu-okna-2';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-okna-2') as Sample, sequentialIds());

  it(`${P}: okna O1 mají různou stranu, parapet, stav i zateplení – je na čem zkusit „různé“`, () => {
    const type = Object.values(m.windowTypes).find((t) => t.mark === 'O1');
    const own = Object.values(m.openings).filter((o) => o.fill?.typeId === type?.id);
    expect(own.map((o) => o.fill && type && handOf(type, o.fill))).toEqual(['L', 'P', 'L', 'L']);
    expect(own.map((o) => o.sill)).toEqual([900, 900, 1200, 900]);
    expect(own.map((o) => o.status)).toEqual(['new', 'new', 'new', 'existing']);
    expect(own.map((o) => o.fill?.insulationOverlap)).toEqual([undefined, undefined, undefined, 0]);
  });
});
