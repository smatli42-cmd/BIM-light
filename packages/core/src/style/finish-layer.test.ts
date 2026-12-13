import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { surfaceLook } from '../covering/color.ts';
import { showsTileJoints3d } from '../covering/draw-joints.ts';
import { allSurfaces } from '../covering/surfaces.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { PROJECT_MIGRATIONS } from '../persistence/migrations.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from '../samples/build.ts';
import { SRAFY_VRSTVY_SCENE } from '../samples/scenes-srafy.ts';
import { showsSurfacePatterns3d } from '../surface-pattern/element-3d.ts';
import { layerForCategory } from '../view/effective.ts';
import { drawView } from '../view/draw-view.ts';
import type { GraphicView } from '../view/types.ts';
import type { View3d } from '../view-3d/types.ts';
import { FINISH_LAYER_ID, withFinishLayer } from './presets/finish-layer.ts';
import { treeLayerId } from './presets/layer-tree.ts';
import type { DisplaySettings } from './types.ts';

// Připomínky uživatele 13. 12. k náhledu H1c: „Úpravy povrchů“ = celé povrchové úpravy (malby, barvy, obklady,
// dlažby jako plocha s barvou) – vlastní kořen stromu ve všech pohledech; spárořez je Šrafy › Spárořez; šrafy
// platí i ve 3D a panel Vrstvy je tam stejný (kombinace).
const P = 'navrh-hladiny-kategorie H1c / připomínka uživatele 13. 12.';
const role = (r: string) => (ps: readonly Primitive[]) => ps.filter((p) => p.source.role === r);
const joints = role('spárořez');
const zones = role('zóna úpravy');

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(SRAFY_VRSTVY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
  };
  const viewId = Object.values(ed.model.views)[0]?.id ?? '';
  const reId = Object.keys(ed.model.roomElevations)[0] ?? '';
  const v3 = (): View3d => Object.values(ed.model.views3d)[0] as View3d;
  const looks = (view: GraphicView) =>
    allSurfaces(ed.model)
      .filter((s) => s.typeId)
      .map((s) => surfaceLook(ed.model, ed.model.rooms[s.roomId]!, s.typeId, view));
  return { ed, run, viewId, reId, v3, looks };
}

describe(`${P}: kořen Úpravy povrchů`, () => {
  it(`${P}: nový projekt má kořen Úpravy povrchů (covering) před Šrafami, Desky bez úprav`, () => {
    const d = createEmptyProject(sequentialIds()).display;
    const root = d.layers[FINISH_LAYER_ID];
    expect(root).toMatchObject({ name: 'Úpravy povrchů', categories: ['covering'] });
    expect(root?.parentId).toBeUndefined();
    expect(layerForCategory(d, 'covering')?.id).toBe(FINISH_LAYER_ID);
    expect(d.layers[treeLayerId('slabs.coverings')]).toBeUndefined();
    const ids = Object.keys(d.layers);
    expect(ids.indexOf(FINISH_LAYER_ID)).toBe(ids.indexOf(treeLayerId('hatches')) - 1);
    expect(d.layers[treeLayerId('hatches.finish')]?.name).toBe('Spárořez');
  });

  it(`${P}: Skrytá → holá konstrukce v půdorysu, výkresu obkladu i ve 3D`, () => {
    const e = editor();
    expect(joints(drawView(e.ed.model, e.viewId).primitives).length).toBeGreaterThan(0);
    expect(zones(drawRoomElevation(e.ed.model, e.reId).primitives).length).toBeGreaterThan(0);
    expect(e.looks(e.v3()).every((l) => l.visible)).toBe(true);
    const hide = { layerId: FINISH_LAYER_ID, mode: 'hidden' };
    e.run('view.setLayerState', { viewId: e.viewId, ...hide });
    e.run('roomElevation.setLayerState', { roomElevationId: e.reId, ...hide });
    e.run('view3d.setLayerState', { viewId: e.v3().id, ...hide });
    expect(joints(drawView(e.ed.model, e.viewId).primitives)).toEqual([]);
    const sheet = drawRoomElevation(e.ed.model, e.reId).primitives;
    expect(zones(sheet)).toEqual([]);
    expect(joints(sheet)).toEqual([]);
    expect(e.looks(e.v3()).some((l) => l.visible)).toBe(false);
  });

  it(`${P}: Šedá → barvy ploch zešednou (výkres obkladu i 3D), spáry v půdorysu světlejší`, () => {
    const e = editor();
    const color = () => zones(drawRoomElevation(e.ed.model, e.reId).primitives)[0];
    const before = { sheet: color(), d3: e.looks(e.v3())[0]?.color };
    const plan = () => joints(drawView(e.ed.model, e.viewId).primitives)[0];
    const planBefore = plan();
    const grey = { layerId: FINISH_LAYER_ID, mode: 'halftone' };
    e.run('view.setLayerState', { viewId: e.viewId, ...grey });
    e.run('roomElevation.setLayerState', { roomElevationId: e.reId, ...grey });
    e.run('view3d.setLayerState', { viewId: e.v3().id, ...grey });
    const fill = (p: Primitive | undefined) => (p?.kind === 'fill' ? p.color : undefined);
    expect(fill(color())).toBeDefined();
    expect(fill(color())).not.toBe(fill(before.sheet));
    expect(e.looks(e.v3())[0]?.color).not.toBe(before.d3);
    const line = (p: Primitive | undefined) => (p?.kind === 'line' ? p.stroke.color : undefined);
    expect(line(plan())).toBeDefined();
    expect(line(plan())).not.toBe(line(planBefore));
  });

  it(`${P}: krok 102 → 103 – Podlahy a podhledy zmizí, jejich stav z kombinace přejde na Úpravy povrchů`, () => {
    const d = createEmptyProject(sequentialIds()).display;
    // Projekt z doby před H1c: covering pod Desky › Podlahy a podhledy, v kombinaci skrytý.
    const desky = Object.values(d.layers).find((l) => l.key === 'slabs')!;
    const old = treeLayerId('slabs.coverings');
    const { [FINISH_LAYER_ID]: _f, ...rest } = d.layers;
    const combos = Object.fromEntries(
      Object.values(d.layerCombinations).map((c) => {
        const { [FINISH_LAYER_ID]: _s, ...states } = c.states;
        return [c.id, { ...c, states: { ...states, [old]: { visible: false, locked: false } } }];
      }),
    );
    const before: DisplaySettings = {
      ...d,
      layers: {
        ...rest,
        [desky.id]: { ...desky, categories: ['slab', 'covering'] },
        [old]: {
          id: old,
          name: 'Podlahy a podhledy',
          kind: 'category',
          categories: ['covering'],
          key: 'slabs.coverings',
          parentId: desky.id,
        },
      },
      layerCombinations: combos,
    };
    const after = withFinishLayer(before);
    expect(after.layers[old]).toBeUndefined();
    expect(after.layers[desky.id]?.categories).toEqual(['slab']);
    for (const c of Object.values(after.layerCombinations)) {
      expect(c.states[old]).toBeUndefined();
      expect(c.states[FINISH_LAYER_ID]?.visible).toBe(false);
    }
    expect(withFinishLayer(after)).toBe(after);
    const migrated = PROJECT_MIGRATIONS[102]!({ display: before } as never) as unknown as Model;
    expect(migrated.display.layers[FINISH_LAYER_ID]).toBeDefined();
  });
});

describe(`${P}: šrafy ve 3D (mění Rozhodl Code H1c-32)`, () => {
  it(`${P}: Spárořez Skrytá vypne spáry ve 3D, tlačítko Spáry je zkratka – zapnutí vrstvu odkryje`, () => {
    const e = editor();
    e.run('view3d.setTileJoints', { viewId: e.v3().id, visible: true });
    expect(showsTileJoints3d(e.ed.model, e.v3())).toBe(true);
    const layerId = treeLayerId('hatches.finish');
    e.run('view3d.setLayerState', { viewId: e.v3().id, layerId, mode: 'hidden' });
    expect(showsTileJoints3d(e.ed.model, e.v3())).toBe(false);
    e.run('view3d.setTileJoints', { viewId: e.v3().id, visible: true });
    expect(showsTileJoints3d(e.ed.model, e.v3())).toBe(true);
    expect(e.v3().local.layerStates?.[layerId]?.visible).toBe(true);
  });

  it(`${P}: Povrchové šrafy Skrytá vypne šrafy ve 3D i přes tlačítko; zapnutí tlačítkem vrstvu odkryje`, () => {
    const e = editor();
    expect(showsSurfacePatterns3d(e.ed.model, e.v3())).toBe(true);
    const layerId = treeLayerId('hatches.surface');
    e.run('view3d.setSurfacePatterns', { viewId: e.v3().id, visible: true });
    e.run('view3d.setLayerState', { viewId: e.v3().id, layerId, mode: 'hidden' });
    expect(showsSurfacePatterns3d(e.ed.model, e.v3())).toBe(false);
    e.run('view3d.setSurfacePatterns', { viewId: e.v3().id, visible: true });
    expect(showsSurfacePatterns3d(e.ed.model, e.v3())).toBe(true);
  });

  it(`${P}: kombinace vrstev i pro 3D pohled (view.setLayerCombination, layerCombination.create)`, () => {
    const e = editor();
    const id = e.v3().id;
    e.run('view3d.setLayerState', { viewId: id, layerId: FINISH_LAYER_ID, mode: 'hidden' });
    e.run('layerCombination.create', { name: '3D bez úprav', viewId: id });
    const combo = Object.values(e.ed.model.display.layerCombinations).find((c) => c.name === '3D bez úprav');
    expect(combo?.states[FINISH_LAYER_ID]?.visible).toBe(false);
    expect(e.v3().layerCombinationId).toBe(combo?.id);
    expect(e.v3().local.layerStates).toBeUndefined();
    e.run('view.setLayerCombination', { viewId: id, combinationId: null });
    expect(e.v3().layerCombinationId).toBeNull();
    expect(e.looks(e.v3()).every((l) => l.visible)).toBe(true);
  });
});
