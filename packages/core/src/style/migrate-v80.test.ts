// Návrh šablon a pohledů 2.1 (SP1): migrace 80 → 81 doplní stylům pořadí, předlohu a výchozí fázi „vše“;
// kresba se nemění (zlaté snímky), pohled s fází null dál ukazuje vše.
import { describe, expect, it } from 'vitest';
import { projectV80toV81 } from './migrate-v80.ts';

type Obj = Record<string, unknown>;
const old = (): Obj => ({
  display: {
    styles: {
      a: { id: 'a', name: 'Studie' },
      b: { id: 'b', name: 'Projekt' },
      'style-electro': { id: 'style-electro', name: 'Elektro' },
      c: { id: 'c', name: 'Pro statika', order: 9 },
    },
  },
});

describe('navrh-sablony-pohledy / část 2.1: migrace 80 → 81', () => {
  it('navrh-sablony-pohledy / část 2.1: styly dostanou pořadí, předlohu a fázi null; uložené hodnoty zůstanou', () => {
    const styles = (projectV80toV81(old())['display'] as Obj)['styles'] as Record<string, Obj>;
    expect(Object.values(styles).map((s) => [s['presetOf'], s['order'], s['phaseFilterId']])).toEqual([
      ['study', 0, null],
      ['project', 1, null],
      ['electro', 2, null],
      [null, 9, null],
    ]);
  });

  it('navrh-sablony-pohledy / část 2.1: poškozená data projdou beze změny', () => {
    expect(projectV80toV81({})).toEqual({});
    expect(projectV80toV81({ display: { styles: { x: 3 } } })).toEqual({ display: { styles: { x: 3 } } });
  });
});
