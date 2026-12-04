import { describe, expect, it } from 'vitest';
import { vec, type View } from '@bim-light/core';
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
