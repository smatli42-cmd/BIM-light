// Návrh šablon a pohledů 3 (SP2): výčet úprav pohledu proti stylu, vrácení jedné úpravy, pravidla pohledu
// (patro 3 před kombinací stylu), zámek „přesně podle stylu“, uložení do stylu a přenos úprav mezi pohledy.
import { describe, expect, it } from 'vitest';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { elementFacts } from '../style/conditions.ts';
import { drawView } from './draw-view.ts';
import { viewDiff } from './diff.ts';

const K = 'navrh-sablony-pohledy';
const RED = '#c62828';
const BLUE = '#1565c0';

function setup(): Fixture & { a: string; b: string; walls: string[] } {
  const f = fixture();
  const walls = room(f);
  const [a] = f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt'), name: 'A' });
  const [b] = f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt'), name: 'B' });
  return Object.assign(f, { a: a as string, b: b as string, walls });
}

const diffIds = (f: Fixture, id: string) => viewDiff(f.model.display, f.model.views[id]!).map((e) => e.id);
const wallColor = (f: Fixture, viewId: string, wallId: string) =>
  resolveGraphics(f.model.display, f.model.views[viewId]!, elementFacts(f.model, f.model.elements[wallId]!))
    .effect.lineColor;
const redRule = (f: Fixture, name = 'Stěny červeně', color = RED) =>
  f.run('rule.create', {
    name,
    conditions: [{ property: 'category', op: 'eq', value: 'wall' }],
    effect: { lineColor: color },
  })[0] as string;
const wallLayer = (f: Fixture) =>
  Object.values(f.model.display.layers).find((l) => l.categories.includes('wall'))!.id;

describe(`${K} / část 3.3: výčet úprav pohledu (view.diff)`, () => {
  it(`${K} / část 3.3: nový pohled je beze změn; úprava shodná se stylem se nepočítá`, () => {
    const f = setup();
    expect(diffIds(f, f.a)).toEqual([]);
    const style = f.model.display.styles[f.style('Projekt')]!;
    f.run('view.setDetail', { viewId: f.a, detail: style.detail });
    f.run('view.setLayerState', { viewId: f.a, layerId: wallLayer(f), visible: true });
    expect(diffIds(f, f.a)).toEqual([]);
  });

  it(`${K} / část 3.3: každá úprava je jeden řádek a mění kresbu; ↺ vrátí jen ji`, () => {
    const f = setup();
    const before = JSON.stringify(drawView(f.model, f.a).primitives);
    const rule = redRule(f);
    f.run('view.setRules', { viewId: f.a, ruleIds: [rule] });
    f.run('view.setLayerState', { viewId: f.a, layerId: wallLayer(f), visible: false });
    expect(diffIds(f, f.a)).toEqual([`layer:${wallLayer(f)}`, `rule:${rule}`]);
    const ruleOnly = JSON.stringify(drawView(f.model, f.a).primitives);
    f.run('view.resetOverrides', { viewId: f.a, ids: [`layer:${wallLayer(f)}`] });
    expect(diffIds(f, f.a)).toEqual([`rule:${rule}`]);
    const withRule = JSON.stringify(drawView(f.model, f.a).primitives);
    expect(withRule).not.toBe(before);
    expect(withRule).not.toBe(ruleOnly);
    f.run('view.resetOverrides', { viewId: f.a, ids: [`rule:${rule}`] });
    expect(JSON.stringify(drawView(f.model, f.a).primitives)).toBe(before);
    expect(f.model.views[f.a]!.local).toEqual({});
  });

  it(`${K} / část 3.3: neznámá úprava se odmítne a nic nezmění`, () => {
    const f = setup();
    expect(f.editor.execute('view.resetOverrides', { viewId: f.a, ids: ['nic'] }).ok).toBe(false);
  });
});

describe(`${K} / část 3.1: pravidla jen pro pohled (patro 3)`, () => {
  it(`${K} / část 3.1: pravidlo pohledu má přednost před kombinací stylu a „proč“ ho jmenuje`, () => {
    const f = setup();
    const blue = redRule(f, 'Stěny modře', BLUE);
    const red = redRule(f);
    // Modré pravidlo se dostane do kombinace přepisů stylu přes pohled B (Uložit do stylu).
    f.run('view.setRules', { viewId: f.b, ruleIds: [blue] });
    f.run('style.applyViewOverrides', { viewId: f.b });
    expect(wallColor(f, f.a, f.walls[0]!)).toBe(BLUE);
    f.run('view.setRules', { viewId: f.a, ruleIds: [red] });
    expect(wallColor(f, f.a, f.walls[0]!)).toBe(RED);
    expect(wallColor(f, f.b, f.walls[0]!)).toBe(BLUE);
  });

  it(`${K} / část 3.1: pravidlo pohledu platí jen v tomto pohledu; „proč“ = pravidlo pohledu`, () => {
    const f = setup();
    const red = redRule(f);
    f.run('view.setRules', { viewId: f.a, ruleIds: [red] });
    const facts = elementFacts(f.model, f.model.elements[f.walls[0]!]!);
    const g = resolveGraphics(f.model.display, f.model.views[f.a]!, facts);
    expect(g.effect.lineColor).toBe(RED);
    expect(g.why.lineColor).toMatchObject({ level: 3, source: 'pravidlo pohledu A: Stěny červeně' });
    expect(wallColor(f, f.b, f.walls[0]!)).not.toBe(RED);
    expect(f.editor.execute('view.setRules', { viewId: f.a, ruleIds: ['nic'] }).ok).toBe(false);
  });
});

describe(`${K} / část 3.4: zámek „přesně podle stylu“`, () => {
  it(`${K} / část 3.4: zamčený pohled odmítne místní úpravu vzhledu, skrytí prvků ne`, () => {
    const f = setup();
    f.run('view.setLock', { viewId: f.a, locked: true });
    const layerId = wallLayer(f);
    const refused = [
      ['view.setLayerState', { viewId: f.a, layerId, visible: false }],
      ['view.setLayerStates', { viewId: f.a, states: { [layerId]: { visible: false } } }],
      ['view.setDetail', { viewId: f.a, detail: 'fine' }],
      ['view.setRules', { viewId: f.a, ruleIds: [redRule(f)] }],
      ['view.setPhaseFilter', { viewId: f.a, filterId: 'all' }],
      ['display.setItems', { viewId: f.a, items: { 'wall.above': { pen: 2 } } }],
      ['view.setParts', { viewId: f.a, parts: { 'window.planHardware': false } }],
      ['view.copyOverrides', { fromViewId: f.b, toViewIds: [f.a] }],
      ['view.loadSettings', { viewId: f.a, fromViewId: f.b }],
    ] as const;
    for (const [name, params] of refused) {
      const r = f.editor.execute(name, params);
      expect(r.ok, name).toBe(false);
      if (!r.ok) expect(r.error.message).toContain('zamčený na styl Projekt');
    }
    f.run('view.hideElements', { viewId: f.a, elementIds: [f.walls[0]] });
    expect(f.model.views[f.a]!.hiddenElements).toEqual([f.walls[0]]);
  });

  it(`${K} / část 3.4: zamknout pohled s úpravami jde jen s volbou; reset je zahodí`, () => {
    const f = setup();
    f.run('view.setLayerState', { viewId: f.a, layerId: wallLayer(f), visible: false });
    expect(f.editor.execute('view.setLock', { viewId: f.a, locked: true }).ok).toBe(false);
    f.run('view.setLock', { viewId: f.a, locked: true, onConflict: 'reset' });
    expect(f.model.views[f.a]).toMatchObject({ locked: true, local: {} });
    expect(f.editor.execute('view.setLock', { viewId: f.viewId, locked: true }).ok).toBe(false);
  });

  it(`${K} / část 3.4: toStyle uloží úpravy do stylu – změna stylu se propíše do jiného pohledu`, () => {
    const f = setup();
    f.run('display.setItems', { viewId: f.a, items: { 'wall.above': { pen: 2 } } });
    f.run('view.setLock', { viewId: f.a, locked: true, onConflict: 'toStyle' });
    expect(f.model.display.styles[f.style('Projekt')]!.items?.['wall.above']).toEqual({ pen: 2 });
    expect(diffIds(f, f.a)).toEqual([]);
    f.run('display.setItems', { styleId: f.style('Projekt'), items: { 'wall.above': { pen: 3 } } });
    const a = JSON.stringify(drawView(f.model, f.a).primitives);
    expect(a).toBe(
      JSON.stringify(drawView(f.model, f.b).primitives).replaceAll(`"view":"${f.b}"`, `"view":"${f.a}"`),
    );
  });
});

describe(`${K} / část 3.3: uložit do stylu, přenést úpravy`, () => {
  it(`${K} / část 3.3: style.applyViewOverrides přenese vrstvu i pravidlo do stylu a změní druhý pohled`, () => {
    const f = setup();
    const red = redRule(f);
    f.run('view.setRules', { viewId: f.a, ruleIds: [red] });
    f.run('view.setLayerState', { viewId: f.a, layerId: wallLayer(f), visible: false });
    const wallsIn = (id: string) =>
      drawView(f.model, id).primitives.filter((p) => f.walls.includes(p.source?.elementId ?? ''));
    expect(wallsIn(f.b).length).toBeGreaterThan(0);
    f.run('style.applyViewOverrides', { viewId: f.a });
    expect(diffIds(f, f.a)).toEqual([]);
    expect(wallColor(f, f.b, f.walls[0]!)).toBe(RED);
    expect(f.model.views[f.b]!.local).toEqual({});
    expect(wallsIn(f.b)).toEqual([]);
    f.editor.undo();
    expect(diffIds(f, f.a)).toHaveLength(2);
    expect(wallColor(f, f.b, f.walls[0]!)).not.toBe(RED);
  });

  it(`${K} / část 3.2: přenést vybrané úpravy na jiné pohledy (kapátko)`, () => {
    const f = setup();
    const red = redRule(f);
    f.run('view.setRules', { viewId: f.a, ruleIds: [red] });
    f.run('view.setDetail', { viewId: f.a, detail: 'fine' });
    f.run('view.copyOverrides', { fromViewId: f.a, toViewIds: [f.b], ids: [`rule:${red}`] });
    expect(diffIds(f, f.b)).toEqual([`rule:${red}`]);
    f.run('view.copyOverrides', { fromViewId: f.a, toViewIds: [f.b] });
    expect(diffIds(f, f.b)).toEqual([`rule:${red}`, 'detail:detail']);
  });

  it(`${K} / část 3.3: Uložit jako nový styl vezme i pravidla pohledu; pohled je beze změn`, () => {
    const f = setup();
    const red = redRule(f);
    f.run('view.setRules', { viewId: f.a, ruleIds: [red] });
    const [styleId] = f.run('style.saveFromView', { viewId: f.a, name: 'Červené stěny' });
    expect(f.model.views[f.a]!.styleId).toBe(styleId);
    expect(diffIds(f, f.a)).toEqual([]);
    expect(wallColor(f, f.a, f.walls[0]!)).toBe(RED);
  });
});
