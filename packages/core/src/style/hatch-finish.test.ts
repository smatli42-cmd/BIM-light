import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample } from '../samples/build.ts';
import { SRAFY_VRSTVY_SCENE } from '../samples/scenes-srafy.ts';
import { drawView } from '../view/draw-view.ts';
import { treeLayerId } from './presets/layer-tree.ts';

// Připomínka uživatele 13. 12. k náhledu H1c: „šrafy úprav povrchů chci ovládat taky“ – Šrafy › Spárořez (dřív Úpravy
// povrchů) skryje / zešední spárořez dlažby a obkladu v půdorysu i ve výkresu obkladu; plocha úpravy zůstane.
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

describe(`${P}: Šrafy › Spárořez`, () => {
  it(`${P}: ukázka má uzel Spárořez, spárořez v půdorysu i ve výkresu obkladu`, () => {
    const e = editor();
    expect(e.ed.model.display.layers[treeLayerId('hatches.finish')]).toMatchObject({
      name: 'Spárořez',
      parentId: treeLayerId('hatches'),
    });
    expect(e.plan().length).toBeGreaterThan(0);
    expect(e.sheet().length).toBeGreaterThan(0);
  });

  it(`${P}: Spárořez Skrytá v půdorysu → bez spárořezu dlažby; Šedá → světlejší spáry`, () => {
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

  it(`${P}: Nastavení zobrazení › Šrafy › Spárořez (display.setItems) skryje spárořez`, () => {
    const e = editor();
    e.run('display.setItems', { viewId: e.viewId, items: { 'hatch.finish': { visible: false } } });
    expect(e.plan()).toEqual([]);
  });

  it(`${P}: hrubá podrobnost okna spáry vypne a Uložit jako nový styl je nevrátí`, () => {
    const e = editor();
    e.run('view.setDetail', { viewId: e.viewId, detail: 'coarse' });
    const before = drawView(e.ed.model, e.viewId).primitives;
    expect(joints(before)).toEqual([]);
    e.run('style.saveFromView', { viewId: e.viewId, name: 'Hrubý' });
    expect(drawView(e.ed.model, e.viewId).primitives).toEqual(before);
  });

  it(`${P}: kombinace „Bez šraf“ skryje šrafy řezu, povrchové i úpravy povrchů`, () => {
    const e = editor();
    const combo = Object.values(e.ed.model.display.layerCombinations).find((c) => c.name === 'Bez šraf');
    e.run('view.setLayerCombination', { viewId: e.viewId, combinationId: combo?.id });
    const ps = drawView(e.ed.model, e.viewId).primitives;
    expect(joints(ps)).toEqual([]);
    expect(ps.filter((p) => p.kind === 'line' && p.source.role === 'povrchová šrafa')).toEqual([]);
  });

  it(`${P}: řez místností – obklad na protější stěně má spárořez, Spárořez Skrytá ho schová`, () => {
    const e = editor();
    // Řez napříč domem (y = 3000) s pohledem k severní stěně zevnitř: obklad do 1,5 m je vidět.
    e.run('section.create', { start: { x: -1000, y: 3000 }, end: { x: 10000, y: 3000 }, direction: 'left' });
    const id = Object.keys(e.ed.model.sections).at(-1) ?? '';
    const inSection = () => joints(drawSection(e.ed.model, id).primitives);
    expect(inSection().length).toBeGreaterThan(0);
    // Spáry jen v obkladu (výška 0 až 1 500 mm) a uvnitř domu (vnitřní líc 0 až 9 000 mm po délce řezu).
    const ys = inSection().flatMap((l) => l.points.map((q) => q.y));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1501);
    e.run('section.setLayerState', { sectionId: id, layerId: treeLayerId('hatches.finish'), mode: 'hidden' });
    expect(inSection()).toEqual([]);
  });

  it(`${P}: řez s pohledem na jižní stěnu (direction right) – spáry v obkladu; styl Studie spárořez nekreslí`, () => {
    const e = editor();
    e.run('section.create', { start: { x: -1000, y: 3000 }, end: { x: 10000, y: 3000 }, direction: 'right' });
    const id = Object.keys(e.ed.model.sections).at(-1) ?? '';
    const project = Object.values(e.ed.model.display.styles).find((st) => st.name === 'Projekt');
    e.run('section.update', { sectionId: id, styleId: project?.id });
    const inSection = () => joints(drawSection(e.ed.model, id).primitives);
    const ys = inSection().flatMap((l) => l.points.map((q) => q.y));
    expect(ys.length).toBeGreaterThan(0);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1501);
    const studie = Object.values(e.ed.model.display.styles).find((st) => st.name === 'Studie');
    e.run('section.update', { sectionId: id, styleId: studie?.id });
    expect(inSection()).toEqual([]);
  });

  it(`${P}: vadná místnost spárořez řezu přeskočí, řez se nakreslí (revize 34-1)`, () => {
    const e = editor();
    e.run('section.create', { start: { x: -1000, y: 3000 }, end: { x: 10000, y: 3000 }, direction: 'left' });
    const id = Object.keys(e.ed.model.sections).at(-1) ?? '';
    const room = Object.values(e.ed.model.rooms)[0];
    if (!room) throw new Error('místnost');
    const coverings = { ...room.coverings, wallZones: 42 };
    const bad = { ...e.ed.model, rooms: { ...e.ed.model.rooms, [room.id]: { ...room, coverings } } };
    const d = drawSection(bad as never, id);
    expect(d.primitives.length).toBeGreaterThan(0);
    expect(d.skipped).toContainEqual(expect.objectContaining({ kind: 'room', id: room.id }));
  });
});
