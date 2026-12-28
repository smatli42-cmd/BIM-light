// Zařízení v podhledu ve 3D (podhledy P7): klik vybere zařízení, ne podhled za ním; podlaží, fáze, vrstva podhledů a skrytí
// ho schovají jako ostatní prvky. Obyčejná zásuvka těleso nemá.
import { buildSample, findSample, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { electroTypeId } from '../../../../packages/core/src/electro/library.ts';
import { fixture, room } from '../../../../packages/core/src/testing/fixture.ts';
import { vec } from '../../../../packages/core/src/geometry/index.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { pickedElement, selectionElements } from './pick-element.ts';
import { modelSolids } from './scene-model.ts';

const P = 'navrh-podhledy P7 / 3D';

function scene() {
  const f = fixture();
  room(f, 4000, 5000);
  const { storeyId } = f;
  const [roomId] = f.run('room.create', { storeyId, point: vec(2000, 2500) });
  const [ceilingId] = f.run('ceiling.create', { roomId, clearHeight: 2600 }) as [Id];
  const [spot] = f.run('ceiling.addFixture', { storeyId, kind: 'spot', point: vec(2000, 2500) }) as [Id];
  const view = () => firstView3d(f.model);
  const shows = (id: Id, storeys: ReadonlySet<Id> | null = null) =>
    modelSolids(f.model, view(), null, storeys).some((s) => s.elementId === id);
  return { f, storeyId, ceilingId, spot, view, shows };
}

describe(P, () => {
  it(`${P}: klik na těleso bodovky vybere bodovku, na desku podhled`, () => {
    const t = scene();
    expect([t.shows(t.spot), t.shows(t.ceilingId)]).toEqual([true, true]);
    expect(pickedElement(t.f.model, t.view(), t.spot)?.id).toBe(t.spot);
    expect(pickedElement(t.f.model, t.view(), t.ceilingId)?.id).toBe(t.ceilingId);
  });

  it(`${P}: skryté podlaží, fáze, vrstva podhledů i skrytý prvek zařízení schovají`, () => {
    const t = scene();
    expect(t.shows(t.spot, new Set(['jiné' as Id]))).toBe(false);
    expect(t.shows(t.spot, new Set([t.storeyId]))).toBe(true);
    const viewId = t.view().id;
    const demolition = Object.values(t.f.model.display.overrideCombinations).find((x) =>
      x.name.includes('bourací'),
    );
    t.f.run('view3d.setPhaseFilter', { viewId, filterId: demolition?.id });
    expect(t.shows(t.spot)).toBe(false);
    t.f.run('view3d.setPhaseFilter', { viewId, filterId: null });
    expect(t.shows(t.spot)).toBe(true);
    t.f.run('view3d.setLayerState', { viewId, layerId: t.f.layer('Podhledy'), visible: false });
    expect([t.shows(t.spot), t.shows(t.ceilingId)]).toEqual([false, false]);
  });

  it(`${P}: F4 u bodovky ukáže ji, zásuvka bez tělesa nic neizoluje`, () => {
    const t = scene();
    const wallId = Object.values(t.f.model.elements).find((e) => e.ifcClass === 'IfcWall')?.id as Id;
    const [socket] = t.f.run('electro.create', { typeId: electroTypeId('socket'), wallId, offset: 1500 });
    expect(selectionElements(t.f.model, [t.spot])).toEqual(new Set([t.spot]));
    expect(selectionElements(t.f.model, [socket as Id])).toEqual(new Set());
  });

  it(`${P}: každé těleso ukázky má prvek modelu s podlažím a stavem`, () => {
    const m = buildSample(findSample('podhledy-zarizeni')!, sequentialIds());
    const ids = new Set(modelSolids(m, firstView3d(m)).map((s) => s.elementId));
    const found = [...ids].map((id) => pickedElement(m, firstView3d(m), id) as Record<string, unknown>);
    expect(found.every((x) => x?.['storeyId'] && x['status'] === 'new')).toBe(true);
    expect([...ids].filter((id) => m.electroElements[id]).length).toBe(12);
  });
});
