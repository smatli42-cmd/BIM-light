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

  it(`${S} 4 / „všechny židle vždy navrchu, jen tahle podle výšky“ a značka 2D pod stolem`, () => {
    const c = start();
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    const params = { width: 1600, depth: 800, height: 750, chairs: 0 };
    const [table] = c.ai.call<string[]>('item.place', { template: 'table', ...at(0, 0), params });
    const chairs = [-500, 500].map((x) =>
      must(c.ai.call<string[]>('item.place', { template: 'chair', ...at(x, -920), rotation: 180 })[0]),
    );
    const ask = (elementId: unknown) =>
      c.ai.call<CoverRow>('furniture.planCover', { viewId: c.viewId, elementId });
    const { items } = c.ai.call<{ items: { id: string; typeId: string }[] }>('item.list');
    const typeIds = [...new Set(items.filter((x) => chairs.includes(x.id)).map((x) => x.typeId))];
    c.ai.call('furniture.setPlanOrder', { typeIds, order: 'top' });
    c.ai.call('furniture.setPlanOrder', { elementIds: [chairs[0]], order: 'auto' });
    expect(chairs.map((id) => ask(id).orderFrom)).toEqual(['piece', 'type']);
    expect(chairs.map((id) => ask(id).state)).toEqual(['partly', 'visible']);

    const [blockId] = c.ai.call<string[]>('block.create', {
      name: 'Taburet',
      purpose: 'symbol',
      units: 'model',
    });
    c.ai.call('draft.create', { blockId, shape: { kind: 'circle', center: { x: 0, y: 0 }, radius: 200 } });
    const place = {
      storeyId: c.storeyId,
      blockId,
      at: { x: 0, y: -800 },
      planOrder: 'auto',
      planHeight: 430,
    };
    const [symbol] = c.ai.call<string[]>('symbol.place', place);
    expect(ask(symbol)).toMatchObject({ state: 'partly', top: 430, coveredBy: [{ id: table }] });
    c.ai.call('symbol.update', { ids: [symbol], planOrder: 'top' });
    expect(c.ai.raw('furniture.planCover', { viewId: c.viewId, elementId: symbol }).ok).toBe(false);
  });

  it('zkušební stavby 2-6 / „starý stůl a židli vybourat“: stav kusů jedním příkazem, výkaz to ví', () => {
    const c = start();
    const put = (template: string, x: number) =>
      must(c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y: 0 } })[0]);
    const elementIds = [put('table', 0), put('chair', 2000)];
    c.ai.call('furniture.setStatus', { elementIds, status: 'demolished' });
    const states = Object.values(c.ai.model().items).map((x) => x.status);
    expect(states).toEqual(['demolished', 'demolished']);
    expect(c.ai.raw('furniture.setStatus', { elementIds, status: 'zbourat' }).ok).toBe(false);
  });
});
