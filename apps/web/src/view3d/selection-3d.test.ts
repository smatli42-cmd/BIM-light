import { describe, expect, it } from 'vitest';
import { pickIdsOf, vec, type View } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { Selection } from '../session/selection.ts';
import { modelSolids } from './scene-model.ts';
import { selected3dIds } from './selection-3d.ts';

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
