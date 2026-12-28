// Střešní okna ve 3D po skrytí vrstvy střech (uživatel 2026-12-28, jako Revit): vrstva, styl nebo pravidlo skryje
// jen střechu, skrytí konkrétní střechy i její okna.
import { buildSample, findSample, sequentialIds, type Id, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { viewSolids } from '../../../../packages/core/src/view-3d-drawing/content.ts';
import { Session } from '../session/session.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { pickedElement } from './pick-element.ts';
import { modelSolids } from './scene-model.ts';
import { SceneCache } from './scene-cache.ts';

const N = 'STAV-okna-dvere 58';

function scene() {
  const s = new Session(buildSample(findSample('stresni-okna') as Sample, sequentialIds()));
  const run = (name: string, params: object) => {
    const r = s.run(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  const view = () => firstView3d(s.model);
  const viewId = view().id;
  const roofId = Object.values(s.model.elements).find((e) => e.category === 'roof')?.id as Id;
  const windows = Object.values(s.model.slabOpenings)
    .filter((o) => o.roofPlace)
    .map((o) => o.id);
  const layer = (name: string) =>
    Object.values(s.model.display.layers).find((l) => l.name === name)?.id as Id;
  /** [je vidět střecha, kolik střešních oken] ve 3D okně; 3D na výkrese musí dát totéž. */
  const shown = () => {
    const count = (solids: readonly { elementId: string }[]) => {
      const ids = new Set(solids.map((x) => x.elementId));
      return [ids.has(roofId), windows.filter((w) => ids.has(w)).length] as const;
    };
    const out = count(modelSolids(s.model, view()));
    expect(count(viewSolids(s.model, view()))).toEqual(out);
    return out;
  };
  return { s, run, view, viewId, roofId, windows, layer, shown };
}

describe(`${N}: střešní okna bez střechy ve 3D`, () => {
  it(`${N}: skrytá vrstva střech skryje střechu se vzory a obrysy, okna zůstanou na místě a jdou vybrat`, () => {
    const t = scene();
    expect(t.shown()).toEqual([true, 4]);
    const only = () => modelSolids(t.s.model, t.view()).filter((x) => t.windows.includes(x.elementId));
    const before = only();
    t.run('view3d.setLayerState', { viewId: t.viewId, layerId: t.layer('Střechy'), visible: false });
    expect(t.shown()).toEqual([false, 4]);
    expect(only()).toEqual(before);
    const scene3d = {
      model: t.s.model,
      view: t.view(),
      openCabinets: false,
      edited: null,
      grey: '',
      reveal: null,
    };
    const c = new SceneCache().build(scene3d);
    expect(c.sheets.filter((x) => 'elementId' in x && x.elementId === t.roofId)).toEqual([]);
    for (const id of t.windows) expect(pickedElement(t.s.model, t.view(), id)?.id).toBe(id);
    t.run('view3d.setLayerState', { viewId: t.viewId, layerId: t.layer('Okna'), visible: false });
    expect(t.shown()).toEqual([false, 0]);
  });

  it(`${N}: kombinace vrstev a pravidlo „skrýt“ na střechy nechají okna vidět`, () => {
    const t = scene();
    const hide = { categoryGraphics: { roof: { visible: false } } };
    const m = t.s.model;
    const styled = { ...t.view(), local: { ...t.view().local, ...hide } };
    const ids = new Set(modelSolids(m, styled).map((x) => x.elementId));
    expect([ids.has(t.roofId), t.windows.every((w) => ids.has(w))]).toEqual([false, true]);
    const rule = {
      ...{ id: 'r', name: 'Bez střech', effect: { visible: false } },
      conditions: [{ property: 'category', op: 'eq', value: 'roof' }],
    };
    const ruled = { ...m, display: { ...m.display, rules: { ...m.display.rules, r: rule } } } as typeof m;
    const view = { ...t.view(), local: { ...t.view().local, ruleIds: ['r'] } };
    const out = new Set(modelSolids(ruled, view).map((x) => x.elementId));
    expect([out.has(t.roofId), t.windows.every((w) => out.has(w))]).toEqual([false, true]);
  });

  it(`${N}: skrytí konkrétní střechy, izolace, podlaží, přepis střechy a filtr rekonstrukce skryjí i její okna`, () => {
    const t = scene();
    const m = t.s.model;
    const count = (view: ReturnType<typeof t.view>, model = m, storeys: ReadonlySet<Id> | null = null) => {
      const ids = new Set(modelSolids(model, view, null, storeys).map((x) => x.elementId));
      return [ids.has(t.roofId), t.windows.filter((w) => ids.has(w)).length];
    };
    const v = t.view();
    const other = Object.values(m.elements).find((e) => e.category === 'wall')?.id as Id;
    expect(count({ ...v, hiddenElements: [t.roofId] })).toEqual([false, 0]);
    expect(count({ ...v, temporary: { mode: 'hide', elementIds: [t.roofId] } })).toEqual([false, 0]);
    expect(count({ ...v, temporary: { mode: 'isolate', elementIds: [other] } })).toEqual([false, 0]);
    expect(count({ ...v, temporary: { mode: 'isolate', elementIds: [t.roofId] } })).toEqual([true, 4]);
    expect(count(v, m, new Set(['jiné']))).toEqual([false, 0]);
    expect(count({ ...v, elementOverrides: { [t.roofId]: { visible: false } } })).toEqual([false, 0]);
    const roof = { ...m.elements[t.roofId], status: 'demolished' };
    const gone = { ...m, elements: { ...m.elements, [t.roofId]: roof } } as typeof m;
    const phase = Object.values(m.display.overrideCombinations).find((c) =>
      c.ruleIds.some(
        (id) =>
          m.display.rules[id]?.effect.visible === false &&
          JSON.stringify(m.display.rules[id]).includes('demolished'),
      ),
    )?.id as Id;
    expect(phase).toBeTruthy();
    expect(count({ ...v, phaseFilterId: phase }, gone)).toEqual([false, 0]);
  });

  it(`${N}: s vypnutou vrstvou střech jde skrýt i izolovat jediné okno`, () => {
    const t = scene();
    t.run('view3d.setLayerState', { viewId: t.viewId, layerId: t.layer('Střechy'), visible: false });
    const [one] = t.windows as [Id];
    const v = t.view();
    const seen = (view: typeof v) => {
      const ids = new Set(modelSolids(t.s.model, view).map((x) => x.elementId));
      return t.windows.filter((w) => ids.has(w));
    };
    expect(seen({ ...v, hiddenElements: [one] })).toEqual(t.windows.slice(1));
    expect(seen({ ...v, temporary: { mode: 'isolate', elementIds: [one] } })).toEqual([one]);
  });
});
