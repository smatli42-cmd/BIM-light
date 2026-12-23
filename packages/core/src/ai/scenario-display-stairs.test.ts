// AI scénář NZ5 (návrh nastavení zobrazení, schodiště): „v tomhle výkresu udělej dvojitý zlom a větší šipku,
// zakryté čáry skryj jen tady a řekni mi proč“ – dva příkazy; AI ověří tabulkou, „proč“ a náhledem.
import { describe, expect, it } from 'vitest';
import { itemRow, must, start, viewStyle, type ItemRow } from './scenario-helpers.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ5';

describe(`AI scénář: ${N} – značka schodiště a zakryté čáry`, () => {
  it(`${N}: styl dostane jiný zlom a šipku, pohled místně bez zakrytých čar; null vrátí výchozí`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
      width: 1000,
    });
    c.ai.call('view.setDetail', { viewId: c.viewId, detail: 'medium' });
    const { styleId } = viewStyle(c);
    const svg = () =>
      c.ai.call<{ svg: string }>('display.preview', { group: 'Schodiště a zábradlí', styleId }).svg;
    const before = svg();
    c.ai.call('display.setItems', {
      styleId,
      items: {
        'stair.breakLine': { options: { shape: 'double' } },
        'stair.walkLine': { options: { arrow: 5 } },
      },
    });
    expect(svg()).not.toBe(before);
    c.ai.call('display.setItems', { viewId: c.viewId, items: { 'stair.hidden': { visible: false } } });
    expect(itemRow(c, { viewId: c.viewId }, 'stair.hidden').visible).toBe(false);
    expect(itemRow(c, { viewId: c.viewId }, 'stair.breakLine').options.shape?.value).toBe('double');
    // „Proč“ u konkrétního schodiště: skryté místní úpravou pohledu, zlom ze stylu.
    const g = c.ai.call<{ items: ItemRow[] }>('element.graphics', { elementId: stairId, viewId: c.viewId });
    const why = (key: string) => must(g.items.find((i) => i.key === key)).why.visible;
    expect(why('stair.hidden').level).toBeGreaterThan(why('stair.breakLine').level);
    c.ai.call('display.setItems', { styleId, items: { 'stair.breakLine': null, 'stair.walkLine': null } });
    expect(svg()).toBe(before);
    // Nesmyslná velikost se odmítne s vysvětlením.
    const bad = c.ai.raw('display.setItems', {
      styleId,
      items: { 'stair.walkLine': { options: { arrow: -1 } } },
    });
    expect(bad.ok).toBe(false);
    expect(bad.error?.message).toContain('arrow');
  });
});
