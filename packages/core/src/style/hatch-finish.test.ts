import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from '../samples/build.ts';
import { SRAFY_VRSTVY_SCENE } from '../samples/scenes-srafy.ts';
import { drawView } from '../view/draw-view.ts';
import { treeLayerId } from './presets/layer-tree.ts';

// Připomínka uživatele 13. 12. k náhledu H1c: „šrafy úprav povrchů chci ovládat taky“ – Šrafy › Úpravy
// povrchů skryje / zešední spárořez dlažby a obkladu v půdorysu i ve výkresu obkladu; plocha úpravy zůstane.
const P = 'navrh-hladiny-kategorie H1c / připomínka uživatele 13. 12.';
const joints = (ps: readonly Primitive[]) =>
  ps.filter(
    (p): p is Extract<Primitive, { kind: 'line' }> => p.kind === 'line' && p.source.role === 'spárořez',
  );

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(SRAFY_VRSTVY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
  };
  const viewId = Object.values(ed.model.views)[0]?.id ?? '';
  const reId = Object.keys(ed.model.roomElevations)[0] ?? '';
  const plan = () => joints(drawView(ed.model, viewId).primitives);
  const sheet = () => joints(drawRoomElevation(ed.model, reId).primitives);
  return { ed, run, viewId, reId, plan, sheet };
}

describe(`${P}: Šrafy › Úpravy povrchů`, () => {
  it(`${P}: ukázka má uzel Úpravy povrchů, spárořez v půdorysu i ve výkresu obkladu`, () => {
    const e = editor();
    expect(e.ed.model.display.layers[treeLayerId('hatches.finish')]).toMatchObject({
      name: 'Úpravy povrchů',
      parentId: treeLayerId('hatches'),
    });
    expect(e.plan().length).toBeGreaterThan(0);
    expect(e.sheet().length).toBeGreaterThan(0);
  });

  it(`${P}: Úpravy povrchů Skrytá v půdorysu → bez spárořezu dlažby; Šedá → světlejší spáry`, () => {
    const e = editor();
    const color = e.plan()[0]?.stroke.color;
    const layerId = treeLayerId('hatches.finish');
    e.run('view.setLayerState', { viewId: e.viewId, layerId, mode: 'halftone' });
    expect(e.plan().length).toBeGreaterThan(0);
    expect(e.plan()[0]?.stroke.color).not.toBe(color);
    e.run('view.setLayerState', { viewId: e.viewId, layerId, mode: 'hidden' });
    expect(e.plan()).toEqual([]);
  });

  it(`${P}: výkres obkladu – roomElevation.setLayerState Skrytá → bez spár, zóny zůstanou`, () => {
    const e = editor();
    const fills = () => drawRoomElevation(e.ed.model, e.reId).primitives.filter((p) => p.kind === 'fill');
    const before = fills().length;
    e.run('roomElevation.setLayerState', {
      roomElevationId: e.reId,
      layerId: treeLayerId('hatches.finish'),
      mode: 'hidden',
    });
    expect(e.sheet()).toEqual([]);
    expect(fills()).toHaveLength(before);
  });

  it(`${P}: Nastavení zobrazení › Šrafy › Úpravy povrchů (display.setItems) skryje spárořez`, () => {
    const e = editor();
    e.run('display.setItems', { viewId: e.viewId, items: { 'hatch.finish': { visible: false } } });
    expect(e.plan()).toEqual([]);
  });

  it(`${P}: kombinace „Bez šraf“ skryje šrafy řezu, povrchové i úpravy povrchů`, () => {
    const e = editor();
    const combo = Object.values(e.ed.model.display.layerCombinations).find((c) => c.name === 'Bez šraf');
    e.run('view.setLayerCombination', { viewId: e.viewId, combinationId: combo?.id });
    const ps = drawView(e.ed.model, e.viewId).primitives;
    expect(joints(ps)).toEqual([]);
    expect(ps.filter((p) => p.kind === 'line' && p.source.role === 'povrchová šrafa')).toEqual([]);
  });
});
