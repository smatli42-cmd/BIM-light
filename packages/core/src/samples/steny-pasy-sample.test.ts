import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { bandName } from '../wall-type/index.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'editor-typu-skladby / pásy, ukázka steny-pasy';

describe(P, () => {
  const m = buildSample(findSample('steny-pasy') as Sample, sequentialIds());
  const type = (name: string) => Object.values(m.wallTypes).find((t) => t.name === name)!;

  it(`${P}: dva typy se soklem 300 a 800 a zídky s různým zakončením`, () => {
    const bands = (name: string) => type(name).bands.map((b, i) => `${bandName(type(name), i)} ${b.height}`);
    expect(bands('Obvodová se soklem 300')).toEqual(['Sokl 300', 'Hlavní pás null']);
    expect(bands('Obvodová se soklem 800')).toEqual(['Sokl 800', 'Hlavní pás null']);
    expect(type('Zídka – konec vnější').wrapEnds).toBe('exterior');
    expect(Object.values(m.elements).filter((e) => e.category === 'wall')).toHaveLength(10);
  });

  it(`${P}: model je celistvý`, () => {
    expect(checkIntegrity(m)).toEqual([]);
  });
});
