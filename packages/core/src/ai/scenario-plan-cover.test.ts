// AI scénář – zakrývání nábytku v půdorysu (docs/STAV-zakryvani-pudorys.md): jen JSON voláními stůl a židle, dotaz
// čím je židle zakrytá, výjimka u kusu, zakrytá část čárkovaně a horní skříňka podle stylu.
import { describe, expect, it } from 'vitest';
import type { CoverRow } from '../plan-cover/report.ts';
import { must, start } from './scenario-helpers.ts';

const S = 'STAV-zakryvani-pudorys';

describe(`AI scénář: ${S}`, () => {
  it(`${S} 4 / „proč není židle celá vidět?“ → dotaz, výjimka příkazem a návrat jedním Zpět`, () => {
    const c = start();
    const put = (template: string, x: number, y: number, more: object) =>
      must(
        c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y }, ...more })[0],
      );
    const table = put('table', 0, 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
    const chair = put('chair', 0, -920, { rotation: 180 });
    const ask = (elementId: string) =>
      c.ai.call<CoverRow>('furniture.planCover', { viewId: c.viewId, elementId });
    expect(ask(chair)).toMatchObject({
      ...{ order: 'auto', state: 'partly', top: 850, aboveCutPlane: null },
      coveredBy: [{ id: table, top: 750, reason: 'height' }],
    });

    c.ai.call('furniture.setPlanOrder', { elementIds: [chair], order: 'top' });
    expect(ask(chair)).toMatchObject({ order: 'top', state: 'visible' });
    expect(ask(table).coveredBy).toMatchObject([{ id: chair, reason: 'order' }]);

    // Všechny kusy najednou a položky stylu, které zakrývání řídí.
    expect(c.ai.call<CoverRow[]>('furniture.planCover', { viewId: c.viewId })).toHaveLength(2);
    const g = c.ai.call<{ items: { key: string }[] }>('element.graphics', {
      viewId: c.viewId,
      elementId: chair,
    });
    expect(g.items.map((x) => x.key)).toEqual(
      expect.arrayContaining(['furniture.covered', 'furniture.above', 'furniture.glass']),
    );
    c.ai.call('display.setItems', {
      viewId: c.viewId,
      items: { 'furniture.covered': { visible: true }, 'furniture.above': { options: { mode: 'none' } } },
    });
    const lamp = put('nightstand', 3000, 0, { elevation: 1800 });
    expect(ask(lamp)).toMatchObject({ state: 'notDrawn', aboveCutPlane: 'none' });
    expect(c.ai.raw('furniture.setPlanOrder', { elementIds: ['neni'], order: 'top' }).ok).toBe(false);
  });
});
