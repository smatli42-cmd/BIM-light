// Pořadí v půdorysu u typu předmětu a u značky 2D (STAV-zakryvani-pudorys, připomínka uživatele 2026-12-26).
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawView } from '../view/draw-view.ts';
import type { CoverRow } from './report.ts';

const S = 'STAV-zakryvani-pudorys pořadí';
type Client = ReturnType<typeof start>;

const primsOf = (c: Client, id: string): Primitive[] =>
  drawView(c.ai.model(), c.viewId).primitives.filter((p) => p.source.elementId === id);
const ysOf = (c: Client, id: string) =>
  primsOf(c, id).flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
const row = (c: Client, elementId: string) =>
  c.ai.call<CoverRow>('furniture.planCover', { viewId: c.viewId, elementId });
const order = (c: Client, p: object) => c.ai.call('furniture.setPlanOrder', p);

/** Stůl 1600 × 800 × 750 (y −800 … 0) a dvě židle téhož typu zasunuté 400 mm pod desku. */
function dining() {
  const c = start();
  const put = (template: string, x: number, y: number, more: object) =>
    must(c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y }, ...more })[0]);
  const table = put('table', 0, 0, { params: { width: 1600, depth: 800, height: 750, chairs: 0 } });
  const [a, b] = [-550, 550].map((x) => put('chair', x, -920, { rotation: 180 })) as [string, string];
  const typeId = must(c.ai.model().items[a]).typeId;
  c.ai.call('item.update', { itemId: b, typeId });
  return { c, table, a, b, typeId };
}

describe(`${S}: typ a kus`, () => {
  it(`${S} / volba u typu platí pro všechny kusy typu, volba u kusu má přednost`, () => {
    const { c, table, a, b, typeId } = dining();
    expect(row(c, a)).toMatchObject({ order: 'auto', orderFrom: 'default', state: 'partly' });
    order(c, { typeIds: [typeId], order: 'top' });
    for (const id of [a, b])
      expect(row(c, id)).toMatchObject({ order: 'top', orderFrom: 'type', state: 'visible' });
    expect(row(c, table).coveredBy.map((x) => x.reason)).toEqual(['order', 'order']);

    order(c, { elementIds: [a], order: 'auto' });
    expect(row(c, a)).toMatchObject({ order: 'auto', orderFrom: 'piece', state: 'partly' });
    order(c, { elementIds: [a], order: 'bottom' });
    expect(row(c, a)).toMatchObject({ order: 'bottom', orderFrom: 'piece' });
    order(c, { elementIds: [a], order: 'type' });
    expect(row(c, a)).toMatchObject({ order: 'top', orderFrom: 'type', state: 'visible' });
    order(c, { typeIds: [typeId], order: 'auto' });
    expect(row(c, a)).toMatchObject({ order: 'auto', orderFrom: 'default' });
    expect(c.ai.model().itemTypes[typeId]).not.toHaveProperty('planOrder');
  });

  it(`${S} / kopie typu pořadí přenese; chybné zadání příkaz odmítne`, () => {
    const { c, a, typeId } = dining();
    order(c, { typeIds: [typeId], order: 'bottom' });
    c.ai.call('itemType.duplicate', { typeId, itemIds: [a] });
    expect(row(c, a)).toMatchObject({ order: 'bottom', orderFrom: 'type' });
    const bad = (p: object) => expect(c.ai.raw('furniture.setPlanOrder', p).ok).toBe(false);
    bad({ order: 'top' });
    bad({ typeIds: [typeId], order: 'type' });
    bad({ typeIds: ['neni'], order: 'top' });
  });
});

describe(`${S}: značka 2D bez tělesa`, () => {
  /** Značka židle 450 × 520 (y −1320 + under …), se šrafou a textem na straně pod deskou. */
  function withSymbol(more: object = {}) {
    const { c, table } = dining();
    const [blockId] = c.ai.call<string[]>('block.create', {
      ...{ name: 'Židle 2D', purpose: 'symbol', units: 'model' },
    });
    const draft = (shape: object) => c.ai.call('draft.create', { blockId, shape });
    const points = [[-225, 0], [225, 0], [225, 520], [-225, 520]].map(([x, y]) => ({ x, y })); // prettier-ignore
    draft({ kind: 'polyline', path: { points, bulges: [0, 0, 0, 0], closed: true } });
    draft({ kind: 'text', at: { x: 0, y: 400 }, text: 'Ž', height: 2.5 });
    const at = { x: 0, y: -920 };
    const [id] = c.ai.call<string[]>('symbol.place', { storeyId: c.storeyId, blockId, at, ...more });
    return { c, table, id: must(id) };
  }
  const texts = (c: Client, id: string) => primsOf(c, id).filter((p) => p.kind === 'text').length;

  it(`${S} / výchozí je vždy navrchu: kreslí se celá po nábytku a nic nezakrývá`, () => {
    const { c, table, id } = withSymbol();
    expect(Math.max(...ysOf(c, id))).toBeCloseTo(-400, 0);
    expect(row(c, table).state).toBe('visible');
    const all = drawView(c.ai.model(), c.viewId).primitives.map((p) => p.source.elementId);
    expect(all.indexOf(id)).toBeGreaterThan(all.lastIndexOf(table));
    expect(c.ai.raw('furniture.planCover', { viewId: c.viewId, elementId: id }).ok).toBe(false);
  });

  it(`${S} / vespod: stůl zakryje čáry i text značky`, () => {
    const { c, table, id } = withSymbol();
    c.ai.call('symbol.update', { ids: [id], planOrder: 'bottom' });
    expect(Math.max(...ysOf(c, id))).toBeCloseTo(-800, 0);
    expect(texts(c, id)).toBe(0);
    expect(row(c, id)).toMatchObject({
      ...{ order: 'bottom', state: 'partly', name: 'značka Židle 2D' },
      coveredBy: [{ id: table }],
    });
    c.ai.call('symbol.update', { ids: [id], planOrder: 'top' });
    expect(texts(c, id)).toBe(1);
    expect(c.ai.model().symbols[id]).not.toHaveProperty('planOrder');
  });

  it(`${S} / podle výšky: nižší značku stůl zakryje, vyšší zakryje stůl`, () => {
    const { c, table, id } = withSymbol({ planOrder: 'auto' });
    expect(row(c, id)).toMatchObject({ order: 'auto', top: 450, state: 'partly' });
    c.ai.call('symbol.update', { ids: [id], planHeight: 900 });
    expect(row(c, id)).toMatchObject({ top: 900, state: 'visible' });
    expect(row(c, table).coveredBy.map((x) => x.id)).toEqual([id]);
  });

  it(`${S} / posun a změna čáry značky se projeví hned (paměť výpočtu)`, () => {
    const { c, id } = withSymbol({ planOrder: 'bottom' });
    primsOf(c, id);
    const m = c.ai.model();
    const line = must(
      Object.values(m.drafts).find((d) => d.owner.kind === 'block' && d.shape.kind !== 'text'),
    );
    c.ai.call('draft.update', { draftIds: [line.id], color: '#c00000' });
    const strokes = primsOf(c, id).flatMap((p) => (p.kind === 'line' ? [p.stroke.color] : []));
    expect(new Set(strokes)).toEqual(new Set(['#c00000']));
    c.ai.call('selection.move', { symbolIds: [id], vector: { x: 0, y: -600 } });
    expect(Math.max(...ysOf(c, id))).toBeCloseTo(-1000, 0);
  });

  it(`${S} / v řezu a na výkresu pořadí značka nemá`, () => {
    const { c, id } = withSymbol();
    const blockId = must(c.ai.model().symbols[id]).blockId;
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: -5000, y: 0 },
      end: { x: 5000, y: 0 },
    });
    const p = { sectionId, blockId, at: { x: 0, y: 0 }, planOrder: 'bottom' };
    expect(c.ai.raw('symbol.place', p).ok).toBe(false);
    // Kopie do řezu pořadí nenese.
    c.ai.call('symbol.update', { ids: [id], planOrder: 'auto', planHeight: 300 });
    const [copy] = c.ai.call<string[]>('symbol.copyTo', { ids: [id], owners: [{ sectionId }] });
    expect(c.ai.model().symbols[must(copy)]).not.toHaveProperty('planOrder');
    expect(c.ai.model().symbols[must(copy)]).not.toHaveProperty('planHeight');
  });
});
