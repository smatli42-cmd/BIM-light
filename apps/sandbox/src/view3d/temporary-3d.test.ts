import { describe, expect, it } from 'vitest';
import { vec, type Model, type View3d } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { modelSolids } from './scene-model.ts';

/** Stěna pod sedlovou střechou a trám; vrací fixture, id a 3D pohled. */
function scene() {
  const f = fixture();
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(-300, -300), b: vec(10300, 6300) },
    shape: 'gable',
    slope: 40,
  });
  const wallId = f.line(vec(5000, 1000), vec(5000, 5000));
  f.run('wall.attachRoof', { wallIds: [wallId] });
  const [beamId] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'collar',
    start: { x: 1000, y: 1000, z: 2600 },
    end: { x: 1000, y: 5000, z: 2600 },
  });
  const v3 = (m: Model): View3d => Object.values(m.views3d)[0]!;
  return { f, roofId: roofId!, wallId, beamId: beamId!, v3 };
}

const meshOf = (m: Model, v: View3d, id: string) =>
  JSON.stringify(modelSolids(m, v).filter((s) => s.elementId === id));
const idsOf = (m: Model, v: View3d) => new Set(modelSolids(m, v).map((s) => s.elementId));

describe('úkol skrytí ve 3D: střecha a ostatní prvky jdou ve 3D skrýt, jen zobrazení', () => {
  it('úkol bod 3: skrytá vrstva Střechy – střecha zmizí, stěna pod ní zůstane dořezaná, trám vidět', () => {
    const { f, roofId, wallId, beamId, v3 } = scene();
    const before = meshOf(f.model, v3(f.model), wallId);
    const layerId = f.layer('Střechy');
    f.run('view3d.setLayerState', { viewId: v3(f.model).id, layerId, visible: false });
    const ids = idsOf(f.model, v3(f.model));
    expect(ids.has(roofId)).toBe(false);
    expect(ids.has(beamId)).toBe(true);
    expect(meshOf(f.model, v3(f.model), wallId)).toBe(before);
  });

  it('úkol bod 3 / Revit HH: dočasně skrytá střecha nemění ořez stěny', () => {
    const { f, roofId, wallId, v3 } = scene();
    const before = meshOf(f.model, v3(f.model), wallId);
    f.run('view.hideTemporary', { viewId: v3(f.model).id, elementIds: [roofId] });
    expect(idsOf(f.model, v3(f.model)).has(roofId)).toBe(false);
    expect(meshOf(f.model, v3(f.model), wallId)).toBe(before);
  });

  it('Revit HI: izolace trámu – ve 3D jen trám; Zobrazit vše vrátí střechu i stěnu', () => {
    const { f, roofId, wallId, beamId, v3 } = scene();
    f.run('view.isolateTemporary', { viewId: v3(f.model).id, elementIds: [beamId] });
    expect([...idsOf(f.model, v3(f.model))]).toEqual([beamId]);
    f.run('view.resetTemporary', { viewId: v3(f.model).id });
    const ids = idsOf(f.model, v3(f.model));
    expect(ids.has(roofId) && ids.has(wallId)).toBe(true);
  });

  it('základ 26: vrstva 3D pohledu nemění půdorys (vlastní vrstvy 3D pohledu)', () => {
    const { f, v3 } = scene();
    const layerId = f.layer('Střechy');
    f.run('view3d.setLayerState', { viewId: v3(f.model).id, layerId, locked: true });
    expect(v3(f.model).local.layerStates?.[layerId]).toEqual({ visible: true, locked: true });
    expect(f.model.views[f.viewId]!.local.layerStates?.[layerId]).toBeUndefined();
  });
});
