import { describe, expect, it } from 'vitest';
import { fieldInfo, pickActive } from './active-field.ts';
import { fieldText } from './NumField.tsx';
import { stepValue } from './number-step.ts';
import { isHot, shownLayer, type Layer } from './Preview.tsx';

const P = 'maketa panelu trámů';
const none = { shift: false, alt: false };

describe(`${P}: pole → pohled a míra na obrázku`, () => {
  it(`${P} / pravidla 1 a 2: rozepsané pole drží, jinak myš, jinak klávesnice`, () => {
    expect(pickActive({ typing: 'a', hover: 'b', keyboard: 'c' })).toBe('a');
    expect(pickActive({ typing: null, hover: 'b', keyboard: 'c' })).toBe('b');
    expect(pickActive({ typing: null, hover: null, keyboard: 'c' })).toBe('c');
    expect(pickActive({ typing: null, hover: null, keyboard: null })).toBeNull();
  });

  it(`${P} / pravidlo 12: řádek nese klíče měr, pohled a větu; vlastní věta má přednost`, () => {
    const help = { 'v hh': ['Osa', 'Bod průřezu.'] as const };
    expect(fieldInfo({ k: 'v hh', v: 'sec' }, help)).toEqual({
      keys: ['v', 'hh'],
      view: 'sec',
      hint: ['Osa', 'Bod průřezu.'],
    });
    const own = fieldInfo({ hint: 'Tady nejde.', hintTitle: 'Průřez' }, help);
    expect(own).toEqual({ keys: [], view: null, hint: ['Průřez', 'Tady nejde.'] });
  });

  it('maketa-editor-typu / 5.1: díl s více klíči svítí u každého svého pole, věta podle prvního klíče', () => {
    expect(isHot('fw fd color', new Set(['fd']))).toBe(true);
    expect(isHot('fw fd color', new Set(['f', '']))).toBe(false);
    expect(isHot(null, new Set(['fd']))).toBe(false);
    expect(fieldInfo({ k: 'linh lin' }, { linh: ['Výška', 'Překlad.'] }).hint).toEqual(['Výška', 'Překlad.']);
  });

  it(`${P} / pravidlo 3: náhled ukáže pohled pole, jinak zvolenou záložku, jinak první`, () => {
    const layers: Layer[] = ['axo', 'sec', 'side'].map((id) => ({ id, svg: () => '' }));
    expect(shownLayer(layers, 'sec', 'side')?.id).toBe('side');
    expect(shownLayer(layers, 'sec', null)?.id).toBe('sec');
    // Zvolená záložka Pásek u krokve není: zůstane první pohled.
    expect(shownLayer(layers, 'brace', null)?.id).toBe('axo');
  });

  it(`${P} / pravidlo 11: šipky po 10 mm (Shift 100, Alt 1) a po 1° (Shift 5) na kulatá čísla`, () => {
    expect(stepValue(480, 1, 'mm', none)).toBe(490);
    expect(stepValue(483, 1, 'mm', none)).toBe(490);
    expect(stepValue(483, -1, 'mm', none)).toBe(480);
    expect(stepValue(480, 1, 'mm', { shift: true, alt: false })).toBe(500);
    expect(stepValue(480, 1, 'mm', { shift: false, alt: true })).toBe(481);
    expect(stepValue(45, -1, '°', none)).toBe(44);
    expect(stepValue(45, 1, '°', { shift: true, alt: false })).toBe(50);
  });

  it(`${P} / část 7: hodnota pole s mezerou po tisících, zlomek mm se neztratí`, () => {
    expect(fieldText(4256, 'mm')).toBe('4\u00a0256');
    expect(fieldText(-450, 'mm')).toBe('-450');
    expect(fieldText(2184.9, 'mm')).toBe('2\u00a0184,9');
    expect(fieldText(1999.97, 'mm')).toBe('2\u00a0000');
    expect(fieldText(22.5, '°')).toBe('22,5');
  });
});
