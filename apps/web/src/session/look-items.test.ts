// Rychlé volby nad položkami kresby (navrh-nastaveni-zobrazeni / NZ6, Rozhodl Code 93–94): mění patro, které v pohledu
// platí, „vypnuto / výchozí“ přebije i styl a jedna volba je jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import {
  buildSample,
  DIMENSION_FORM_ITEMS,
  dimensionForm,
  dimensionFormPatches,
  findSample,
  sequentialIds,
  viewItemSpec,
  type DimensionForm,
  type ItemPatches,
} from '@bim-light/core';
import { localKeys, resetLookItems, setLookItems } from './look-items.ts';
import { Session } from './session.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ6';
const base = buildSample(findSample('koty-styly')!, sequentialIds());

function setup() {
  const s = new Session(base);
  const form = () => dimensionForm(s.model.display, s.view);
  const set = (p: Partial<DimensionForm>) => setLookItems(s, s.view, dimensionFormPatches(p));
  const local = (items: ItemPatches) => s.run('display.setItems', { viewId: s.view.id, items });
  return { s, form, set, local };
}

describe(`${N}: rychlé volby kót a razítka`, () => {
  it(`${N}: bez místní úpravy mění styl, s ní jen pohled`, () => {
    const { s, form, set, local } = setup();
    set({ textHeight: 3.5 });
    expect(localKeys(s.view, DIMENSION_FORM_ITEMS)).toEqual([]);
    local({ 'dimension.text': { options: { size: 5 } } });
    set({ textHeight: 4 });
    expect(form().textHeight).toBe(4);
    const style = s.model.display.styles[s.view.styleId]!;
    expect(style.items?.['dimension.text']?.options?.['size']).toBe(3.5);
  });

  it(`${N} (kontrola rozdílu 2026-12-25): vypnutí platí i v pohledu, když hodnotu nastavil styl`, () => {
    const { form, set, local } = setup();
    set({ extensionLength: 5, fontFamily: 'Arial', lineType: 'dashed' });
    local({
      'dimension.line': { pen: 2 },
      'dimension.extension': { color: '#1010c0' },
      'dimension.text': { color: '#1010c0' },
    });
    set({ extensionLength: null, fontFamily: null, lineType: null });
    expect(form()).toMatchObject({ extensionLength: null, fontFamily: null, lineType: 'solid' });
  });

  it(`${N} / STAV-interier 4: barva kót platí i pro výškové kóty, zrušení ji vrátí; jeden krok Zpět`, () => {
    const { s, set, form } = setup();
    const color = (k: 'levelDim.mark' | 'levelDim.text') =>
      viewItemSpec(s.model.display, s.view, k).color.value;
    const before = color('levelDim.mark');
    set({ color: '#0055ff' });
    expect([color('levelDim.mark'), color('levelDim.text'), form().color]).toEqual(Array(3).fill('#0055ff'));
    s.undo();
    expect(form().color).toBeNull();
    s.redo();
    set({ color: null });
    expect(color('levelDim.mark')).toBe(before);
  });

  it(`${N}: výchozí vrátí styl i místní úpravu najednou`, () => {
    const { s, form, set, local } = setup();
    set({ textHeight: 3.5 });
    local({ 'dimension.text': { options: { size: 5 } } });
    resetLookItems(s, s.view, DIMENSION_FORM_ITEMS);
    expect(form().textHeight).toBe(2.5);
    s.undo();
    expect(form().textHeight).toBe(5);
  });
});
