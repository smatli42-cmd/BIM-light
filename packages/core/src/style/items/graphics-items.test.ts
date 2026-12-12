// Návrh nastavení zobrazení (2026-12-08) části 2.1, 2.3 a 6: funkce grafiky zná položky kresby – `g.item()`
// bere hodnoty ze stylu, místní úpravy pohledu, pravidla i přepisu prvku a z významů čar projektu a stylu;
// příkazy display.setItems / resetItems / setLineMeanings zapisují jen odchylky.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { isViewModified } from '../../view/effective.ts';
import { elementFacts } from '../conditions.ts';
import { resolveGraphics } from '../graphics.ts';
import { exportDisplayPackage, parseDisplayPackage } from '../package.ts';
import { itemVisibleInView, viewItemSpec } from './view-items.ts';

const K = 'návrh nastavení zobrazení';

function scene() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(4000, 0));
  const g = () => {
    const view = f.model.views[f.viewId]!;
    return resolveGraphics(f.model.display, view, elementFacts(f.model, f.wall(wallId)));
  };
  const styleId = () => f.model.views[f.viewId]!.styleId;
  return { f, wallId, g, styleId };
}

describe('návrh nastavení zobrazení 2.3: položky ve funkci grafiky', () => {
  it(`${K} 2.1: čára nad rovinou řezu = pero 5, dvojčerchovaná, barva prvku; proč = význam čáry`, () => {
    const { g } = scene();
    expect(g().item('wall.above')?.stroke).toEqual({
      pen: 5,
      color: '#000000',
      lineType: 'dash-double-dot-fine',
    });
    const why = g().itemState('wall.above').why;
    expect(why.pen).toMatchObject({ level: 1, source: 'význam čáry Nad rovinou řezu' });
    expect(why.lineType.source).toBe('význam čáry Nad rovinou řezu');
  });

  it(`${K} 2.1: význam čáry jde změnit ve stylu (jen ten styl) i v projektu (všechny styly)`, () => {
    const { f, g, styleId } = scene();
    f.run('display.setLineMeanings', { styleId: styleId(), meanings: { above: { pen: 2 } } });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 2, lineType: 'dash-double-dot-fine' });
    expect(g().itemState('wall.above').why.pen).toMatchObject({ level: 2 });
    expect(g().itemState('wall.above').why.pen.source).toMatch(/^styl .* · význam čáry Nad rovinou řezu$/);
    f.run('display.setLineMeanings', { meanings: { above: { lineType: 'dashed' } } });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 2, lineType: 'dashed' });
    // Jiný styl: pero z projektu (5), typ čáry z projektu (už čárkovaná).
    const other = Object.values(f.model.display.styles).find((s) => s.id !== styleId())!;
    f.run('view.setStyle', { viewId: f.viewId, styleId: other.id });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 5, lineType: 'dashed' });
    // null = výchozí: styl zpět na projekt, projekt zpět na tovární.
    f.run('display.setLineMeanings', { meanings: { above: null } });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 5, lineType: 'dash-double-dot-fine' });
    expect(f.model.display.lineMeanings.above).toEqual({ pen: 5, lineType: 'dash-double-dot-fine' });
  });

  it(`${K} 2.3: styl < místní úprava pohledu; úprava = „upraveno“ a null ji vrátí`, () => {
    const { f, g, styleId } = scene();
    f.run('display.setItems', { styleId: styleId(), items: { 'wall.above': { pen: 3 } } });
    expect(g().item('wall.above')?.stroke.pen).toBe(3);
    expect(isViewModified(f.model.views[f.viewId]!)).toBe(false);
    f.run('display.setItems', { viewId: f.viewId, items: { 'wall.above': { pen: 1, lineType: 'dotted' } } });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 1, lineType: 'dotted' });
    expect(g().itemState('wall.above').why.pen).toMatchObject({ level: 4 });
    expect(isViewModified(f.model.views[f.viewId]!)).toBe(true);
    f.run('display.setItems', { viewId: f.viewId, items: { 'wall.above': { pen: null } } });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 3, lineType: 'dotted' });
    f.run('display.setItems', { viewId: f.viewId, items: { 'wall.above': null } });
    expect(f.model.views[f.viewId]!.local.items).toBeUndefined();
    expect(isViewModified(f.model.views[f.viewId]!)).toBe(false);
  });

  it(`${K} 2.3: přepis prvku smí mířit na položku (patro 5 a 6) a přebije styl i pohled`, () => {
    const { f, g, wallId } = scene();
    f.run('display.setItems', { viewId: f.viewId, items: { 'wall.above': { pen: 1 } } });
    f.run('element.setGraphicOverride', {
      elementIds: [wallId],
      effect: { items: { 'wall.above': { pen: 4, color: '#ff0000' } } },
    });
    expect(g().item('wall.above')?.stroke).toMatchObject({ pen: 4, color: '#ff0000' });
    expect(g().itemState('wall.above').why.pen).toMatchObject({ level: 5 });
    f.run('element.setGraphicOverride', {
      elementIds: [wallId],
      viewId: f.viewId,
      effect: { items: { 'wall.above': { visible: false } } },
    });
    expect(g().item('wall.above')).toBeNull();
    expect(g().itemState('wall.above').why.visible).toMatchObject({ level: 6 });
  });

  it(`${K} 2.3: pravidlo smí mířit na položku (patro 3)`, () => {
    const { f, g } = scene();
    const d = f.model.display;
    const combo = Object.values(d.overrideCombinations)[0]!;
    const rule = {
      id: 'r-test',
      name: 'Stěny nad řezem tence',
      conditions: [{ property: 'category', op: 'eq' as const, value: 'wall' }],
      effect: { items: { 'wall.above': { pen: 1 } } },
    };
    const display = {
      ...d,
      rules: { ...d.rules, [rule.id]: rule },
      overrideCombinations: { ...d.overrideCombinations, [combo.id]: { ...combo, ruleIds: [rule.id] } },
      styles: Object.fromEntries(
        Object.values(d.styles).map((s) => [s.id, { ...s, overrideCombinationId: combo.id }]),
      ),
    };
    const view = f.model.views[f.viewId]!;
    const wall = Object.values(f.model.elements)[0]!;
    const r = resolveGraphics(display, view, elementFacts(f.model, wall));
    expect(r.item('wall.above')?.stroke.pen).toBe(1);
    expect(r.itemState('wall.above').why.pen).toMatchObject({
      level: 3,
      source: 'Stěny nad řezem tence · položka Stěna nad rovinou řezu',
    });
    void g;
  });

  it(`${K} 2.4: podrobnost je předloha – místní podrobnost pohledu změní tovární hodnotu, úprava stylu platí dál`, () => {
    const { f } = scene();
    const view = () => f.model.views[f.viewId]!;
    f.run('view.setDetail', { viewId: f.viewId, detail: 'medium' });
    expect(itemVisibleInView(f.model.display, view(), 'beam.axis')).toBe(false);
    f.run('view.setDetail', { viewId: f.viewId, detail: 'fine' });
    expect(itemVisibleInView(f.model.display, view(), 'beam.axis')).toBe(true);
    f.run('display.setItems', { styleId: view().styleId, items: { 'beam.axis': { visible: false } } });
    expect(itemVisibleInView(f.model.display, view(), 'beam.axis')).toBe(false);
    expect(viewItemSpec(f.model.display, view(), 'beam.axis').visible.why).toMatchObject({ level: 2 });
  });
});

describe('návrh nastavení zobrazení 6: příkazy display.setItems, resetItems, setLineMeanings', () => {
  it(`${K} 6: setItems odmítne neznámou položku, pero u položky bez čáry a dva cíle najednou`, () => {
    const { f, styleId } = scene();
    const bad = (params: unknown) => f.editor.execute('display.setItems', params);
    expect(bad({ styleId: styleId(), items: { 'okno.nesmysl': { visible: true } } }).ok).toBe(false);
    expect(bad({ styleId: styleId(), items: { 'window.sills': { pen: 2 } } }).ok).toBe(false);
    expect(bad({ styleId: styleId(), items: { 'wall.above': { pen: 0 } } }).ok).toBe(false);
    expect(bad({ styleId: styleId(), items: { 'wall.above': { color: 'red' } } }).ok).toBe(false);
    expect(bad({ styleId: styleId(), viewId: f.viewId, items: {} }).ok).toBe(false);
    expect(bad({ items: {} }).ok).toBe(false);
    expect(bad({ styleId: styleId(), items: { 'window.sills': { visible: true } } }).ok).toBe(true);
  });

  it(`${K} 2.4: styl ukládá jen odchylky; resetItems vrátí položku, skupinu nebo vše`, () => {
    const { f, styleId } = scene();
    const style = () => f.model.display.styles[styleId()]!;
    f.run('display.setItems', {
      styleId: styleId(),
      items: { 'wall.above': { pen: 2 }, 'slab.above': { pen: 2 }, 'window.sills': { visible: true } },
    });
    f.run('display.setLineMeanings', { styleId: styleId(), meanings: { hidden: { pen: 1 } } });
    expect(Object.keys(style().items ?? {})).toEqual(['wall.above', 'slab.above', 'window.sills']);
    f.run('display.resetItems', { styleId: styleId(), group: 'Stěny' });
    expect(Object.keys(style().items ?? {})).toEqual(['slab.above', 'window.sills']);
    f.run('display.resetItems', { styleId: styleId(), keys: ['slab.above'] });
    expect(style().items).toEqual({ 'window.sills': { visible: true } });
    expect(style().lineMeanings).toEqual({ hidden: { pen: 1 } });
    f.run('display.resetItems', { styleId: styleId(), lineMeanings: true });
    expect(style().items).toBeUndefined();
    expect(style().lineMeanings).toBeUndefined();
    expect(f.editor.execute('display.resetItems', { styleId: styleId(), group: 'Nic' }).ok).toBe(false);
    // Kontrola NZ1: významy čar má jen styl – u pohledu příkaz neprojde tiše bez účinku.
    const viewId = Object.keys(f.model.views)[0];
    expect(f.editor.execute('display.resetItems', { viewId, lineMeanings: true }).ok).toBe(false);
  });

  it(`${K} 6: jeden příkaz = jeden krok Zpět`, () => {
    const { f, g, styleId } = scene();
    f.run('display.setItems', { styleId: styleId(), items: { 'wall.above': { pen: 2 } } });
    f.editor.undo();
    expect(g().item('wall.above')?.stroke.pen).toBe(5);
  });

  it('základ 31: položky a významy čar se přenáší v balíčku zobrazení (export → import)', () => {
    const { f, styleId } = scene();
    f.run('display.setItems', {
      styleId: styleId(),
      items: { 'wall.above': { pen: 2, lineType: 'dashed' } },
    });
    f.run('display.setLineMeanings', { styleId: styleId(), meanings: { above: { pen: 3 } } });
    f.run('display.setLineMeanings', { meanings: { axis: { lineType: 'dash-dot-short' } } });
    const parsed = parseDisplayPackage(exportDisplayPackage(f.model.display));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const s = parsed.settings.styles[styleId()]!;
    expect(s.items).toEqual({ 'wall.above': { pen: 2, lineType: 'dashed' } });
    expect(s.lineMeanings).toEqual({ above: { pen: 3 } });
    expect(parsed.settings.lineMeanings?.axis.lineType).toBe('dash-dot-short');
  });

  it('základ 31: balíček s neplatnou hodnotou položky se odmítne, neznámý klíč položky nevadí', () => {
    const { f, styleId } = scene();
    const pack = (items: unknown) => {
      const d = JSON.parse(exportDisplayPackage(f.model.display));
      d.styles[styleId()].items = items;
      return parseDisplayPackage(JSON.stringify(d));
    };
    expect(pack({ 'wall.above': { pen: 'tlustě' } }).ok).toBe(false);
    expect(pack({ 'budouci.polozka': { visible: false } }).ok).toBe(true);
  });
});
