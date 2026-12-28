// Výběr ve 3D podle registru druhů: klik i „Zobrazit výběr ve 3D“ fungují pro každý druh, který má ve 3D těleso.
import { describe, expect, it } from 'vitest';
import { CROSS_RULES, itemLayerId, itemOf, itemsOfKind, type ElementKind, type Id } from '@bim-light/core';
import { kindsScene } from '../../../../packages/core/src/testing/kinds-scene.ts';
import { selectIds } from '../session/groups.ts';
import { Session } from '../session/session.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { pickedElement } from './pick-element.ts';
import { BODY_KINDS } from '@bim-light/core/solids-3d';
import { modelSolids } from './scene-model.ts';
import { show3D } from './state.ts';

const kinds = [...BODY_KINDS];

/** Scéna, kde má okno výplň – otvory se ve 3D vybírají za ni. */
function scene() {
  const f = kindsScene();
  const wall = itemsOfKind(f.model, 'wall')[1]?.id;
  f.run('window.place', { wallId: wall, template: 'okno-2k', offset: 1500 });
  return f;
}
const ofKind = (f: ReturnType<typeof scene>, k: ElementKind) => itemsOfKind(f.model, k)[0]?.id as Id;

describe('fronta 57-2: klik ve 3D vybere každý druh z registru', () => {
  it.each(kinds)('%s má těleso a klik ho vybere, v zamčené vrstvě ne', (kind) => {
    const f = scene();
    const id = ofKind(f, kind);
    expect(CROSS_RULES[kind].selectable).toBe(true);
    expect(modelSolids(f.model, firstView3d(f.model)).some((s) => s.elementId === id)).toBe(true);
    expect(pickedElement(f.model, firstView3d(f.model), id)?.id).toBe(id);
    const it = itemOf(f.model, id);
    // Zařízení v podhledu zamyká vrstva podhledů.
    const layerOf = kind === 'electro' ? itemOf(f.model, ofKind(f, 'ceiling')) : it;
    const layerId = layerOf && itemLayerId(f.model, layerOf);
    f.run('view3d.setLayerState', { viewId: firstView3d(f.model).id, layerId, locked: true });
    expect(pickedElement(f.model, firstView3d(f.model), id)).toBeUndefined();
  });

  it('každé těleso scény jde kliknutím vybrat', () => {
    const f = scene();
    const view = firstView3d(f.model);
    const ids = new Set(modelSolids(f.model, view).map((s) => s.elementId));
    expect([...ids].filter((id) => pickedElement(f.model, view, id)?.id !== id)).toEqual([]);
    expect([...ids].some((id) => f.model.openings[id])).toBe(true);
  });

  it('neznámé id a otvor bez výplně = klik do prázdna', () => {
    const f = scene();
    const view = firstView3d(f.model);
    const empty = Object.values(f.model.openings).find((o) => !o.fill);
    expect(pickedElement(f.model, view, null)).toBeUndefined();
    expect(pickedElement(f.model, view, 'nic')).toBeUndefined();
    expect(pickedElement(f.model, view, empty?.id ?? '')).toBeUndefined();
  });
});

describe('fronta 55-3: Zobrazit výběr ve 3D (F4) zná každý druh s tělesem', () => {
  const isolated = (s: Session) => firstView3d(s.model).temporary?.elementIds ?? null;

  it.each(kinds)('%s', (kind) => {
    const f = scene();
    const s = new Session(f.model);
    selectIds(s, [ofKind(f, kind)]);
    show3D(s, true);
    expect(isolated(s)).toEqual([ofKind(f, kind)]);
    const shown = new Set(modelSolids(s.model, firstView3d(s.model)).map((x) => x.elementId));
    expect(shown.has(ofKind(f, kind))).toBe(true);
  });

  it('otvor = jeho stěna; místnost a anotace nic neizolují', () => {
    const f = scene();
    const s = new Session(f.model);
    const o = itemsOfKind(f.model, 'opening')[0];
    selectIds(s, [o?.id as Id]);
    show3D(s, true);
    expect(isolated(s)).toEqual([o?.record.hostId]);
    selectIds(s, [ofKind(f, 'room'), ofKind(f, 'dimension')]);
    show3D(s, true);
    expect(isolated(s)).toBeNull();
  });
});
