// Převod 192 → 193 (docs/navrh-zarizovaci-predmety.md 7, Z5): starší sprcha zůstane bez ruční sprchy, jak byla.
import { describe, expect, it } from 'vitest';
import { handShowerOff } from './migrate-hand-shower.ts';

const T = 'navrh-zarizovaci-predmety 7';

describe(`${T}: převod na formát 193`, () => {
  it(`${T}: starší sprcha i její typ mají ruční sprchu vypnutou, ostatní předměty se nezmění`, () => {
    const old = {
      itemTypes: {
        s: { source: { template: 'shower' }, params: { axis: 1100 } },
        w: { source: { template: 'wcWall' }, params: { seat: 430 } },
      },
      items: { a: { typeId: 's', params: { axis: 1200 } }, b: { typeId: 'w', params: {} } },
      walls: {},
    };
    const now = handShowerOff(old);
    expect(now).toEqual({
      ...old,
      itemTypes: { ...old.itemTypes, s: { source: { template: 'shower' }, params: { axis: 1100, hand: 0 } } },
      items: { ...old.items, a: { typeId: 's', params: { axis: 1200, hand: 0 } } },
    });
    expect(handShowerOff(now)).toEqual(now);
  });

  it(`${T}: projekt bez sprchy projde beze změny`, () => {
    const data = { itemTypes: {}, items: {} };
    expect(handShowerOff(data)).toBe(data);
  });
});
