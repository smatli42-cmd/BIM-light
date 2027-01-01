import { describe, expect, it } from 'vitest';
import { wholeSetting } from './shading-values.ts';

const T = 'návrh venkovních žaluzií / příklad 6';

describe(T, () => {
  it(`${T}: na fasádu jdou i výchozí hodnoty, ať okna nezdědí stažení nebo barvu ze svého typu`, () => {
    const p = wholeSetting({ kind: 'Z-90' }, true);
    expect(p).toMatchObject({
      kind: 'Z-90',
      drawn: 0,
      rails: 'surface',
      colorRef: 'RAL 9006',
      boxHeight: null,
    });
  });

  it(`${T}: vlastní barva bez kódu nedostane kód výchozí barvy; do typu se výchozí hodnoty nezapisují`, () => {
    expect(wholeSetting({ kind: 'Z-90', color: '#123456' }, true)).toMatchObject({
      color: '#123456',
      colorRef: null,
    });
    expect(wholeSetting({ kind: 'Z-90' }, false)).toMatchObject({ drawn: null, color: null });
  });

  it('nálezy z praxe 1. 1. 2027 / žaluzie: starší Z-70 bez zapsané hloubky přenese na cíl svých 130, ne dnešních 120', () => {
    expect(wholeSetting({ kind: 'Z-70' }, true).boxDepth).toBe(130);
    expect(wholeSetting({ kind: 'Z-70', boxDepth: 120 }, true).boxDepth).toBe(120);
    expect(wholeSetting({ kind: 'Z-90' }, true).boxDepth).toBeNull();
  });
});
