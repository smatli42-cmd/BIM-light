// Značky 2D jsou anotace pohledu – 3D je nečte (docs/navrh-znacky-2d.md kap. 14, příklad 3).
import { describe, expect, it } from 'vitest';
import { vec, type View } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { modelSolids } from './scene-model.ts';

describe('navrh-znacky-2d / Z1 3: značka není ve 3D', () => {
  it('navrh-znacky-2d / Z1 3: vložený strom nepřidá ani nezmění žádné těleso', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(5000, 0));
    const view = () => f.model.views[f.viewId] as View;
    const before = modelSolids(f.model, view());
    const [b] = f.run('block.create', { name: 'Strom – shora', purpose: 'symbol', units: 'model' });
    f.run('draft.create', { blockId: b, shape: { kind: 'circle', center: vec(0, 0), radius: 2000 } });
    f.run('symbol.place', { storeyId: f.storeyId, blockId: b, at: vec(1000, 2000) });
    const after = modelSolids(f.model, view());
    expect(before.length).toBeGreaterThan(0);
    expect(after).toEqual(before);
  });
});
