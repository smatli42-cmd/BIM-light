// AI scénář – skrýt kategorii prvku (docs/navrh-hladiny-kategorie.md 4.8, H3): „skryj v tomhle pohledu všechny
// stěny, v celé sadě kóty, a pak to vrať“ → view.hideCategoryOf, style.hideCategoryOf → view.hidden → zpět.
import { describe, expect, it } from 'vitest';
import type { HiddenCategory } from '../view/index.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-hladiny-kategorie 4.8 (H3)';

interface Hidden {
  categories: HiddenCategory[];
  bySet: { styleId: string };
}

describe(`AI scénář: ${P} / skrýt kategorii`, () => {
  it(`${P}: AI skryje kategorii v pohledu a v sadě, přečte, co ji skrývá, a odkryje ji`, () => {
    const c = start();
    const [wall = ''] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
    });
    const [dim = ''] = c.ai.call<string[]>('dimension.create', {
      kind: 'length',
      ref: { wallId: wall, face: 'ref' },
      viewId: c.viewId,
    });
    const v = { viewId: c.viewId };
    const now = () => c.ai.call<Hidden>('view.hidden', v);
    const { styleId } = now().bySet;
    c.ai.call('view.hideCategoryOf', { ...v, elementIds: [wall] });
    c.ai.call('style.hideCategoryOf', { styleId, elementIds: [dim] });
    expect(now().categories.map((x) => [x.name, x.by])).toEqual([
      ['Stěny', 'view'],
      ['Kóty', 'set'],
    ]);
    const why = c.ai.call<unknown>('element.graphics', { ...v, elementId: wall });
    expect(JSON.stringify(why)).toContain('vrstva Stěny – skryto úpravou pohledu');

    const dims = must(now().categories.find((x) => x.by === 'set')).layerId;
    c.ai.call('view.unhideCategories', v);
    c.ai.call('style.unhideCategories', { styleId, layerIds: [dims] });
    expect(now().categories).toEqual([]);

    // Všechny prvky stejného typu najednou.
    c.ai.call('view.hideElements', { ...v, elementIds: [wall], sameType: true });
    expect(c.ai.call<{ elements: { id: string }[] }>('view.hidden', v).elements.map((e) => e.id)).toEqual([
      wall,
    ]);
  });
});
