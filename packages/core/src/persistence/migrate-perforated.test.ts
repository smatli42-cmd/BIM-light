// Převod 195 → 196 (docs/navrh-podhledy.md, P9): akustická skladba dostane děrování, nic dalšího se nezmění.
import { describe, expect, it } from 'vitest';
import { perforatedCeilings } from './migrate-perforated.ts';

const T = 'navrh-podhledy P9';

describe(`${T}: převod na formát 196`, () => {
  it(`${T}: PO6 z knihovny i její kopie jsou děrované, vlastní dělení a ostatní skladby zůstanou`, () => {
    const old = {
      ceilings: { c: { typeId: 'a', height: { from: 'floor', value: 2600 } } },
      ceilingTypes: {
        a: { mark: 'PO6', source: { itemId: 'po6' }, layers: [{ thickness: 25 }] },
        b: { mark: 'PO5', source: { itemId: 'po5' }, panel: { kind: 'tile', width: 600, length: 1200 } },
        c: { mark: 'PO6b', source: { itemId: 'po6' }, panel: { kind: 'slat', width: 90, gap: 20 } },
        d: { mark: 'PO9' },
        e: { mark: 'PO10', layers: [{ name: 'Děrovaná SDK deska', thickness: 12.5 }] },
      },
    };
    const now = perforatedCeilings(old);
    expect(now).toEqual({
      ...old,
      ceilingTypes: {
        ...old.ceilingTypes,
        a: { ...old.ceilingTypes.a, panel: { kind: 'perforated', hole: 8, pitch: 18 } },
        e: { ...old.ceilingTypes.e, panel: { kind: 'perforated', hole: 8, pitch: 18 } },
      },
    });
    expect(perforatedCeilings(now)).toBe(now);
  });

  it(`${T}: projekt bez akustické skladby projde beze změny`, () => {
    const data = { ceilingTypes: { b: { source: { itemId: 'po5' } } } };
    expect(perforatedCeilings(data)).toBe(data);
  });
});
