// Revize vzhledu kresby 30. 12. 2026 (docs/revize/2026-12-30-vzhled-a-3d.md): uložení úprav pohledu, vývoz a
// dovoz nastavení, pravidla grafiky a povrchové šrafy podle nastavení položky.
import { describe, expect, it } from 'vitest';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { viewDiff } from '../view/diff.ts';
import { drawView } from '../view/draw-view.ts';
import { exportDisplayPackage } from './package.ts';

const R = 'revize 2026-12-30-vzhled-a-3d';
const WALL_RULE = [{ property: 'category', op: 'eq', value: 'wall' }];

describe(`${R}: uložení úprav pohledu do stylu`, () => {
  const own = () => {
    const f = fixture();
    f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
    const [viewId = ''] = f.run('view.save', { viewId: f.viewId, name: 'Uložený' });
    f.run('layerCombination.create', { name: 'Moje', viewId });
    const layerId = Object.values(f.model.display.layers).find((l) => l.categories.includes('wall'))!.id;
    f.run('view.setLayerState', { viewId, layerId, visible: false });
    return { f, viewId, layerId };
  };

  it(`${R}: pohled s vlastní kombinací vrstev po uložení do stylu vypadá stejně`, () => {
    const { f, viewId, layerId } = own();
    const before = drawView(f.model, viewId).primitives;
    f.run('style.applyViewOverrides', { viewId });
    expect(drawView(f.model, viewId).primitives).toEqual(before);
    const style = f.model.display.styles[f.model.views[viewId]!.styleId]!;
    expect(f.model.display.layerCombinations[style.layerCombinationId]!.states[layerId]?.visible).toBe(false);
    // Od 1. 1. 2027 (sada okna) se uloží i vlastní kombinace, pohled pak úpravu nemá.
    expect(viewDiff(f.model.display, f.model.views[viewId]!)).toEqual([]);
  });

  it(`${R}: zamknutí s uložením do stylu takovou úpravu vrstvy tiše nezahodí`, () => {
    const { f, viewId, layerId } = own();
    const before = drawView(f.model, viewId).primitives;
    f.run('view.setLock', { viewId, locked: true, onConflict: 'toStyle' });
    const { styles, layerCombinations } = f.model.display;
    const style = styles[f.model.views[viewId]!.styleId]!;
    expect(layerCombinations[style.layerCombinationId]!.states[layerId]?.visible).toBe(false);
    expect(drawView(f.model, viewId).primitives).toEqual(before);
  });

  it(`${R}: styl uložený z pohledu je v přepínači vidět, je poslední a název nemá okrajové mezery`, () => {
    const f = fixture();
    const from = f.model.views[f.viewId]!.styleId;
    f.run('style.setOptions', { styleId: from, hidden: true });
    f.run('style.saveFromView', { viewId: f.viewId, name: ' Nový ' });
    const made = f.model.display.styles[f.model.views[f.viewId]!.styleId]!;
    const orders = Object.values(f.model.display.styles).map((s) => s.order);
    expect(made).toMatchObject({ name: 'Nový', hidden: false });
    expect(made.order).toBe(Math.max(...orders.map((o) => o ?? 0)));
    expect(new Set(orders).size).toBe(orders.length);
  });
});

describe(`${R}: vývoz a dovoz nastavení`, () => {
  it(`${R}: skupina anotací s vlastní čárou se z vyvezeného balíčku načte zpět`, () => {
    const f = fixture();
    const id = Object.values(f.model.display.layers).find((l) => l.kind === 'annotation')!.id;
    f.run('annotationLayer.setLine', { layerId: id, pen: 5, color: '#ff0000', lineType: 'dashed' });
    const before = f.model.display;
    f.run('display.import', { json: exportDisplayPackage(before), mode: 'replace' });
    expect(f.model.display).toEqual(before);
  });

  it(`${R}: „ponechat obojí“ – kopie stylu má i skupinu anotací řezu ze své kopie vrstev`, () => {
    const f = fixture();
    const old = new Set(Object.keys(f.model.display.styles));
    f.run('display.import', { json: exportDisplayPackage(f.model.display), mode: 'keep-both' });
    const { styles, layers } = f.model.display;
    const copies = Object.values(styles).filter((s) => !old.has(s.id) && s.sectionAnnotationLayerId);
    expect(copies.length).toBeGreaterThan(0);
    for (const s of copies) expect(layers[s.sectionAnnotationLayerId!]?.name).toMatch(/\(2\)$/);
  });
});

describe(`${R}: hodnoty, které kresbu rozbijí, příkaz odmítne`, () => {
  it.each([
    ['neznámá kategorie', { conditions: [{ ...WALL_RULE[0], value: 'nic' }], effect: { cutPen: 2 } }],
    ['barva slovem', { conditions: WALL_RULE, effect: { lineColor: 'zelená' } }],
    ['neznámá vlastnost', { conditions: WALL_RULE, effect: { barva: '#ff0000' } }],
    [
      'neznámá šrafa',
      { conditions: WALL_RULE, effect: { hatch: { hatchId: 'x', pen: 1, lineColor: null } } },
    ],
  ])(`${R}: pravidlo grafiky – %s`, (_name, p) => {
    expect(() => fixture().run('rule.create', { name: 'P', ...p })).toThrow();
  });

  it(`${R}: tloušťka pera 35 mm a text 5 m vysoký jsou překlep`, () => {
    const f = fixture();
    expect(() => f.run('display.setPenWidth', { pen: 4, scale: 50, mm: 35 })).toThrow();
    expect(() => f.run('display.setPaperSizes', { paperSizes: { dimensionText: 5000 } })).toThrow();
  });
});

describe(`${R}: povrchová šrafa poslechne položku kresby`, () => {
  const scene = () => {
    const newId = sequentialIds();
    const ed = new Editor(buildSample(findSample('povrchove-srafy')!, newId), {
      registry: createCoreRegistry(),
      newId,
    });
    const viewId = Object.keys(ed.model.views)[0]!;
    const strokes = () =>
      drawView(ed.model, viewId).primitives.flatMap((p) =>
        p.kind === 'line' && p.source.role === 'povrchová šrafa' ? [p.stroke] : [],
      );
    const set = (value: object | null) =>
      ed.execute('display.setItems', { viewId, items: { 'slab.surfacePattern': value } });
    return { strokes, set };
  };

  it(`${R}: barva a pero nastavené u položky platí, obnovení vrátí barvu povrchu`, () => {
    const s = scene();
    const before = s.strokes();
    expect(before.length).toBeGreaterThan(0);
    expect(s.set({ color: '#ff0000', pen: 6 }).ok).toBe(true);
    expect(s.strokes()[0]).toMatchObject({ color: '#ff0000', pen: 6 });
    s.set(null);
    expect(s.strokes()).toEqual(before);
  });
});
