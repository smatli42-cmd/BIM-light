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
});
