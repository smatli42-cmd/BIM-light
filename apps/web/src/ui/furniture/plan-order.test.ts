// Věta „proč“ u pořadí nábytku v půdorysu (STAV-zakryvani-pudorys 4).
import { describe, expect, it } from 'vitest';
import type { CoverRow, Model } from '@bim-light/core';
import { coverText, sharedOrder } from './PlanOrder.tsx';

const S = 'STAV-zakryvani-pudorys 4';
const ROW: CoverRow = {
  ...{
    id: 'z',
    mark: 'N01',
    name: 'Židle',
    order: 'auto',
    state: 'visible',
    percent: 0,
    orderFrom: 'default',
  },
  ...{ top: 850, aboveCutPlane: null, coveredBy: [] },
};
const over = (n: number, reason: 'height' | 'order' = 'height') => ({
  ...{ id: `s${n}`, mark: `N0${n}`, name: 'Stůl', top: 750, reason },
});

describe(`${S}: věta, čím je kus zakrytý`, () => {
  it(`${S} / celý vidět, zčásti a celý zakrytý s výškou zakrývajícího kusu`, () => {
    expect(coverText(ROW)).toBe('V půdorysu je celý vidět.');
    expect(coverText({ ...ROW, state: 'partly', percent: 60, coveredBy: [over(2)] })).toBe(
      'Zčásti zakrytý (60 %): N02 Stůl (výška 750 mm). Vlastní výška 850 mm.',
    );
    expect(coverText({ ...ROW, state: 'covered', percent: 100, coveredBy: [over(2, 'order')] })).toBe(
      'Zakrytý: N02 Stůl (má přednost). Vlastní výška 850 mm.',
    );
  });
  it(`${S} / víc než tři kusy se zkrátí, horní kus řekne volbu stylu`, () => {
    const many = [2, 3, 4, 5].map((n) => over(n));
    expect(coverText({ ...ROW, state: 'partly', percent: 90, coveredBy: many })).toContain(' a další (1)');
    expect(coverText({ ...ROW, aboveCutPlane: 'dashed' })).toContain('čárkovaně a nezakrývá');
    expect(coverText({ ...ROW, state: 'notDrawn', aboveCutPlane: 'none' })).toBe(
      'Celý nad rovinou řezu: sada ho v půdorysu nekreslí.',
    );
  });
});

describe(`${S} a 6: společná hodnota výběru`, () => {
  const model = (type: object) =>
    ({
      ...{ cabinets: { c: { id: 'c' } }, items: { i: { id: 'i', typeId: 't' } }, worktops: {} },
      itemTypes: { t: { id: 't', ...type } },
    }) as unknown as Model;
  it(`${S} / předmět se řídí typem; ve výběru se skříní ukáže platnou hodnotu`, () => {
    expect(sharedOrder(model({}), ['i'], true)).toBe('type');
    expect(sharedOrder(model({}), ['i', 'c'], false)).toBe('auto');
    expect(sharedOrder(model({ planOrder: 'top' }), ['i', 'c'], false)).toBe('');
  });
});
