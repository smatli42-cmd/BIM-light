import { describe, expect, it } from 'vitest';
import { pickIdsOf, vec, type View } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { Selection } from '../session/selection.ts';
import { modelSolids } from './scene-model.ts';
import { selected3dIds } from './selection-3d.ts';
import { pickedElement } from './pick-element.ts';

describe('připomínka uživatele 2026-11-30 (okna 3): vybrané okno je ve 3D poznat', () => {
  it('výběr otvoru s oknem zvýrazní celé těleso výplně (rám, křídla, sklo mají id otvoru)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(5000, 0));
    const [o] = f.run('window.place', { wallId: w, template: 'okno-2k', offset: 1500 });
    const solids = modelSolids(f.model, f.model.views[f.viewId] as View);
    const fill = solids.filter((x) => x.elementId === o);
    expect(fill.length).toBeGreaterThan(2); // rám, křídla, sklo…
    const sel = new Selection();
    sel.only('openingIds', [o!]);
    expect(selected3dIds(sel)).toContain(o);
  });
});

describe('připomínka uživatele (nábytek 2026-12-13): vybraný nábytek je ve 3D poznat', () => {
  it('vybraná skříň a předmět dostanou barvu výběru na všech dílech (tělesa mají id prvku)', () => {
    const f = fixture();
    const [cab] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 820,
      height: 1500,
      depth: 280,
    });
    const [item] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: { x: 3000, y: 0 } });
    const solids = modelSolids(f.model, f.model.views[f.viewId] as View);
    expect(solids.filter((x) => x.elementId === cab).length).toBeGreaterThan(0);
    expect(solids.filter((x) => x.elementId === item).length).toBeGreaterThan(0);
    const sel = new Selection();
    sel.setKinds(pickIdsOf(f.model, [cab!, item!]));
    expect(selected3dIds(sel)).toEqual(expect.arrayContaining([cab, item]));
  });
});

describe('STAV-nabytek E4e (připomínka uživatele 2026-12-13): pracovní deska a dřez jdou vybrat ve 3D', () => {
  it('klik na těleso desky a dřezu vybere prvek; výběr desky dostane barvu výběru', () => {
    const f = fixture();
    const base = { storeyId: f.storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
    const cabs = [0, 600].map((x) => f.run('cabinet.create', { ...base, point: vec(x, 0) })[0]!);
    const [wt] = f.run('worktop.create', { cabinetIds: cabs });
    const [sink] = f.run('item.place', { template: 'sink', storeyId: f.storeyId, point: { x: 600, y: 540 } });
    const view = f.model.views[f.viewId] as View;
    const solids = modelSolids(f.model, view);
    expect(solids.some((x) => x.elementId === wt)).toBe(true);
    expect(pickedElement(f.model, view, wt!)?.id).toBe(wt);
    expect(pickedElement(f.model, view, sink!)?.id).toBe(sink);
    const sel = new Selection();
    sel.setKinds(pickIdsOf(f.model, [wt!, sink!]));
    expect(selected3dIds(sel)).toEqual(expect.arrayContaining([wt, sink]));
  });
});
