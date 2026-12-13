import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { NO_HATCH } from '../hatch/registry.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { PROJECT_MIGRATIONS } from '../persistence/migrations.ts';
import { buildSample } from '../samples/build.ts';
import { POVRCHOVE_SRAFY_SCENE } from '../samples/scenes-povrchove-srafy.ts';
import { drawView } from '../view/draw-view.ts';
import { resolveGraphics } from './graphics.ts';
import { elementFacts } from './conditions.ts';
import { layerForSubject } from './layer-tree.ts';
import { treeLayerId } from './presets/layer-tree.ts';

// Pokyn uživatele 13. 12. (H1c): povrchové šrafy a šrafy řezu jako samostatné položky stromu vrstev a
// volby v Nastavení zobrazení; Revit V/G › Cut Patterns / Surface Patterns.
const P = 'navrh-hladiny-kategorie H1c / pokyn uživatele 13. 12.';
type Hatch = Extract<Primitive, { kind: 'hatch' }>;
const layerByKey = (m: Model, key: string) =>
  Object.values(m.display.layers).find((l) => l.key === key)?.id ?? '';

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(POVRCHOVE_SRAFY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const viewId = Object.values(ed.model.views)[0]?.id ?? '';
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
  };
  const prims = () => drawView(ed.model, viewId).primitives;
  const cut = () => prims().filter((p): p is Hatch => p.kind === 'hatch' && p.source.role === 'šrafa');
  const wallCut = () => cut().filter((h) => ed.model.elements[h.source.elementId ?? '']?.category === 'wall');
  const surface = () => prims().filter((p) => p.kind === 'line' && p.source.role === 'povrchová šrafa');
  const wall = () => Object.values(ed.model.elements).find((e) => e.category === 'wall');
  const why = () => {
    const w = wall();
    if (!w) throw new Error('stěna');
    return resolveGraphics(ed.model.display, ed.model.views[viewId] as never, elementFacts(ed.model, w));
  };
  // Studie kreslí řez šedou výplní bez šraf – šrafy řezu ukazuje styl Projekt.
  const project = Object.values(ed.model.display.styles).find((s) => s.name === 'Projekt')?.id;
  run('view.setStyle', { viewId, styleId: project });
  const setLayer = (key: string, mode: string) =>
    run('view.setLayerState', { viewId, layerId: treeLayerId(key), mode });
  return { ed, viewId, run, cut: wallCut, surface, why, setLayer };
}

describe(`${P}: šrafy ve stromu vrstev`, () => {
  it(`${P}: nový projekt má Šrafy › Šrafy řezu a Povrchové šrafy; žádný prvek do nich nepatří`, () => {
    const { ed } = editor();
    const d = ed.model.display;
    expect(d.layers[treeLayerId('hatches')]).toMatchObject({ name: 'Šrafy', kind: 'category' });
    expect(d.layers[treeLayerId('hatches.cut')]?.parentId).toBe(treeLayerId('hatches'));
    expect(d.layers[treeLayerId('hatches.surface')]?.name).toBe('Povrchové šrafy');
    for (const category of ['wall', 'slab', 'roof'] as const)
      expect(layerForSubject(d, { category })?.key?.startsWith('hatches')).toBeFalsy();
  });

  it(`${P}: Povrchové šrafy skrytá → terasa bez prken, šrafy řezu stěn zůstanou`, () => {
    const e = editor();
    const cut = e.cut().length;
    expect(e.surface().length).toBeGreaterThan(0);
    e.setLayer('hatches.surface', 'hidden');
    expect(e.surface()).toEqual([]);
    expect(e.cut()).toHaveLength(cut);
    expect(e.cut().every((h) => h.hatch.id !== NO_HATCH)).toBe(true);
    expect(e.why().itemState('slab.surfacePattern').why.visible.source).toBe(
      'vrstva Povrchové šrafy – skrytá (úprava pohledu)',
    );
  });

  it(`${P}: Šrafy řezu skrytá → jen výplň řezu (šrafa bez čar), proč = vrstva; povrchové zůstanou`, () => {
    const e = editor();
    const before = e.cut();
    const surface = e.surface().length;
    e.setLayer('hatches.cut', 'hidden');
    const after = e.cut();
    expect(after).toHaveLength(before.length);
    expect(after.every((h) => h.hatch.id === NO_HATCH)).toBe(true);
    expect(after.map((h) => h.fillColor)).toEqual(before.map((h) => h.fillColor));
    expect(e.surface()).toHaveLength(surface);
    expect(e.why().why.hatch.source).toBe('vrstva Šrafy řezu – skrytá (úprava pohledu)');
  });

  it(`${P} (kontrola rozdílu): skrytá šrafa řezu nechá i vlastní výplň materiálu`, () => {
    const e = editor();
    for (const m of Object.values(e.ed.model.materials))
      e.run('material.update', { materialId: m.id, fillColor: '#ffe0a0' });
    const before = e.cut().map((h) => h.fillColor);
    expect(before).toContain('#ffe0a0');
    e.setLayer('hatches.cut', 'hidden');
    expect(e.cut().map((h) => h.fillColor)).toEqual(before);
  });

  it(`${P} / pokyn uživatele 13. 12. (mění Rozhodl Code H1c-32): vrstva Povrchové šrafy Skrytá platí i ve 3D`, () => {
    const e = editor();
    const id = layerByKey(e.ed.model, 'hatches.surface');
    // Skrytá ve všech kombinacích (i v té, kterou má styl 3D pohledu) – kombinace „Bez šraf“ nebo AI.
    for (const combinationId of Object.keys(e.ed.model.display.layerCombinations))
      e.run('layerCombination.setStates', { combinationId, states: { [id]: { mode: 'hidden' } } });
    const v3 = Object.values(e.ed.model.views3d)[0];
    const slab = Object.values(e.ed.model.elements).find((x) => x.category === 'slab');
    if (!v3 || !slab) throw new Error('3D pohled a deska');
    const facts = elementFacts(e.ed.model, slab);
    expect(resolveGraphics(e.ed.model.display, v3, facts).itemState('slab.surfacePattern').visible).toBe(
      false,
    );
  });

  it(`${P}: Šedá → čáry šraf prolnuté s bílou (pero beze změny), rodič Šrafy zešedne obě`, () => {
    const e = editor();
    const before = e.cut();
    const lines = e.surface() as Extract<Primitive, { kind: 'line' }>[];
    e.setLayer('hatches', 'halftone');
    const after = e.cut();
    expect(after.map((h) => h.pen)).toEqual(before.map((h) => h.pen));
    expect(after[0]?.lineColor).not.toBe(before[0]?.lineColor);
    expect(after[0]?.hatch.id).toBe(before[0]?.hatch.id);
    const grey = e.surface() as Extract<Primitive, { kind: 'line' }>[];
    expect(grey).toHaveLength(lines.length);
    expect(grey[0]?.stroke.color).not.toBe(lines[0]?.stroke.color);
    expect(e.why().why.hatch.source).toBe('vrstva Šrafy – šedá (úprava pohledu)');
  });

  it(`${P}: Šrafy skrytá → obě skryté; stěna sama zůstane`, () => {
    const e = editor();
    e.setLayer('hatches', 'hidden');
    expect(e.surface()).toEqual([]);
    expect(e.cut().every((h) => h.hatch.id === NO_HATCH)).toBe(true);
    expect(e.why().effect.visible).toBe(true);
  });
});

describe(`${P}: šrafy v Nastavení zobrazení (položky hatch.cut, hatch.surface)`, () => {
  it(`${P}: vypnutí ve stylu platí pro pohledy stylu, proč = položka stylu`, () => {
    const e = editor();
    const styleId = e.ed.model.views[e.viewId]?.styleId ?? '';
    e.run('display.setItems', { styleId, items: { 'hatch.surface': { visible: false } } });
    expect(e.surface()).toEqual([]);
    e.run('display.setItems', { styleId, items: { 'hatch.cut': { visible: false } } });
    expect(e.cut().every((h) => h.hatch.id === NO_HATCH)).toBe(true);
    expect(e.why().why.hatch.source).toContain('Šrafy řezu');
  });

  it(`${P}: vypnutí v pohledu (Tento pohled) jen v pohledu`, () => {
    const e = editor();
    e.run('display.setItems', { viewId: e.viewId, items: { 'hatch.cut': { visible: false } } });
    expect(e.cut().every((h) => h.hatch.id === NO_HATCH)).toBe(true);
    expect(e.why().why.hatch.level).toBe(4);
  });

  it(`${P}: výchozí stav – šrafy kreslí jako dřív (proč šrafy = kategorie, ne vrstva)`, () => {
    const e = editor();
    expect(e.cut().length).toBeGreaterThan(0);
    expect(e.cut().every((h) => h.hatch.id !== NO_HATCH)).toBe(true);
    expect(e.why().why.hatch.source).not.toContain('vrstva');
  });
});

describe(`${P}: krok 103 → 104 doplní uzly Šraf`, () => {
  it(`${P}: projekt bez uzlů Šraf je po kroku má, ostatní vrstvy beze změny`, () => {
    const { ed } = editor();
    const d = ed.model.display;
    const layers = Object.fromEntries(
      Object.entries(d.layers).filter(([, l]) => !l.key?.startsWith('hatches')),
    );
    const old = { display: { ...d, layers } } as unknown as Record<string, unknown>;
    const step = PROJECT_MIGRATIONS[103];
    if (!step) throw new Error('krok 103');
    const next = (step(old) as unknown as Model).display;
    expect(Object.keys(next.layers).filter((id) => id.startsWith('lt-hatches'))).toHaveLength(4);
    for (const [id, l] of Object.entries(layers)) expect(next.layers[id]).toEqual(l);
  });
});
