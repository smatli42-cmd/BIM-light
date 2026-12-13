import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { SRAFY_VRSTVY_SCENE } from '../samples/scenes-srafy.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { FINISH_LAYER_ID } from './presets/finish-layer.ts';

// Připomínka uživatele 13. 12. k náhledu H1c: „v řezu chci vidět malby a barvy, nejen spárořez“ – líce stěn
// v řezu a pohledu mají barvu úpravy pod spárořezem; v půdorysu barva podlahy (Archicad Cover fill) jako
// volba stylu, ve výchozích stylech vypnutá. Obojí řídí vrstva Úpravy povrchů.
const P = 'navrh-hladiny-kategorie H1c / připomínka uživatele 13. 12.';
type Fill = Extract<Primitive, { kind: 'fill' }>;
const fills = (ps: readonly Primitive[]) =>
  ps.filter((p): p is Fill => p.kind === 'fill' && p.source.role === 'barva úpravy');
const firstIndex = (ps: readonly Primitive[], role: string) => ps.findIndex((p) => p.source.role === role);

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(SRAFY_VRSTVY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
    return r;
  };
  const viewId = Object.values(ed.model.views)[0]?.id ?? '';
  const cutId = Object.values(ed.model.sections).find((s) => s.name === 'Řez interiérem')?.id ?? '';
  const section = () => drawSection(ed.model, cutId).primitives;
  const plan = (id = viewId) => drawView(ed.model, id).primitives;
  return { ed, run, viewId, cutId, section, plan };
}

describe(`${P}: barva úprav v řezu, pohledu a půdorysu`, () => {
  it(`${P}: řez interiérem – malba a obklad v barvě na severní stěně, pod spárořezem a šrafami`, () => {
    const e = editor();
    const ps = e.section();
    const colored = fills(ps);
    expect(colored.length).toBeGreaterThan(0);
    // Béžová malba nad obkladem (nad 1 500 mm) a bílý obklad pod ní: dvě různé barvy.
    expect(new Set(colored.map((f) => f.color)).size).toBeGreaterThanOrEqual(2);
    const ys = colored.flatMap((f) => f.polygon.map((q) => q.y));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...ys)).toBeGreaterThan(1500);
    expect(firstIndex(ps, 'barva úpravy')).toBeLessThan(firstIndex(ps, 'spárořez'));
  });

  it(`${P}: otvor barvu přeruší – plocha barvy je menší než líc bez otvorů`, () => {
    const e = editor();
    const area = (poly: readonly { x: number; y: number }[]) =>
      Math.abs(
        poly.reduce((a, p, i) => {
          const q = poly[(i + 1) % poly.length]!;
          return a + p.x * q.y - q.x * p.y;
        }, 0),
      ) / 2;
    const total = fills(e.section()).reduce((a, f) => a + area(f.polygon), 0);
    const ys = fills(e.section()).flatMap((f) => f.polygon.map((q) => q.y));
    const xs = fills(e.section()).flatMap((f) => f.polygon.map((q) => q.x));
    const box = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    expect(total).toBeLessThan(box * 0.99);
  });

  it(`${P}: vrstva Úpravy povrchů – Skrytá schová barvy v řezu, Šedá je zešedí; položka covering.wallFill vypne`, () => {
    const e = editor();
    const before = fills(e.section())[0]?.color;
    e.run('section.setLayerState', { sectionId: e.cutId, layerId: FINISH_LAYER_ID, mode: 'halftone' });
    expect(fills(e.section())[0]?.color).not.toBe(before);
    e.run('section.setLayerState', { sectionId: e.cutId, layerId: FINISH_LAYER_ID, mode: 'hidden' });
    expect(fills(e.section())).toEqual([]);
    e.run('section.resetLayers', { sectionId: e.cutId });
    const styleId = e.ed.model.sections[e.cutId]!.styleId;
    e.run('display.setItems', { styleId, items: { 'covering.wallFill': { visible: false } } });
    expect(fills(e.section())).toEqual([]);
  });

  it(`${P}: půdorys – barva podlahy pod vším ostatním jen se zapnutou položkou (výchozí styly ne)`, () => {
    const e = editor();
    const ps = e.plan();
    const floor = fills(ps);
    expect(floor.length).toBeGreaterThan(0);
    expect(firstIndex(ps, 'barva úpravy')).toBeLessThan(firstIndex(ps, 'spárořez'));
    // Nový pohled podlaží (výchozí styl bez místní volby) barvu podlahy nekreslí.
    const v = e.ed.model.views[e.viewId]!;
    const [other] = e.run('view.create', { storeyId: v.storeyId, styleId: v.styleId }).created ?? [];
    expect(fills(e.plan(other))).toEqual([]);
    e.run('view.setLayerState', { viewId: e.viewId, layerId: FINISH_LAYER_ID, mode: 'halftone' });
    expect(fills(e.plan())[0]?.color).not.toBe(floor[0]?.color);
    e.run('view.setLayerState', { viewId: e.viewId, layerId: FINISH_LAYER_ID, mode: 'hidden' });
    expect(fills(e.plan())).toEqual([]);
  });
});
