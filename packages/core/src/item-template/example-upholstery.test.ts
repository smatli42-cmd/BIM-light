// Vzory čalounění desky (docs/STAV-calouneni.md 1–3): uložení, převzaté míry, plocha i tloušťka v celém rozsahu.
import { describe, expect, it } from 'vitest';
import { isClosedMesh } from '../mesh/index.ts';
import { UPHOLSTERY_LIBRARY } from './example-upholstery.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { fitTakes, partMountOf, takesOf } from './furniture-part.ts';

const P = 'STAV-calouneni';
const ALL = Object.entries(UPHOLSTERY_LIBRARY);

describe('Vzory čalounění desky', () => {
  it.each(ALL)(`${P} 1, 3: %s převezme plochu, drží tloušťku a projde celým rozsahem měr`, (_key, def) => {
    expect(partMountOf(def)).toBe('upholstery');
    expect(takesOf(def)).toEqual({ width: 'šířka', height: 'výška', depth: 'pěna' });
    const own = Object.fromEntries(def.params.map((p) => [p.key, p.default as number]));
    const p = fitTakes(def, own, { width: 733, height: 281 });
    expect(p).toMatchObject({ šířka: 733, výška: 281, pěna: own['pěna'] });
    const e = evaluateTemplate(def, p);
    expect([e.issues, e.failed]).toEqual([[], []]);
    expect([e.envelope.w, e.envelope.d, e.envelope.h].map(Math.round)).toEqual([733, own['pěna'], 281]);
    for (const s of e.solids) if (s.mesh) expect(isClosedMesh(s.mesh), s.name).toBe(true);
    // Moc hustý vzor na ploše 4 × 3 m je hlášený limit, ne chyba tvaru.
    const failed = flexTemplate(def).failed.flatMap((x) => x.problems);
    expect(failed.filter((x) => !x.includes('rozděl na pole'))).toEqual([]);
  });

  it(`${P} 1: bez zapsaných převzatých měr se poznají podle názvu`, () => {
    const { takes: _t, ...def } = UPHOLSTERY_LIBRARY['upholstery-plain']!;
    expect(takesOf(def)).toEqual({ width: 'šířka', height: 'výška', depth: 'pěna' });
  });
});
