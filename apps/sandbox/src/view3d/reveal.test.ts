import { describe, expect, it } from 'vitest';
import { vec, type View3d } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { modelSolids } from './scene-model.ts';
import { revealSolids, unhiddenView } from './reveal.ts';

const COLORS = { hidden: '#d62828', ghost: '#b4b4b4' };

describe('úkol Zobrazit skryté prvky (Revit žárovka): skryté červeně, ostatní bledě', () => {
  it('Revit Skrýt v pohledu: skrytá stěna ve 3D chybí; v režimu Zobrazit skryté je červená, druhá bledá', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    const viewId = Object.keys(f.model.views3d)[0]!;
    f.run('view.hideElements', { viewId, elementIds: [a] });
    const v: View3d = f.model.views3d[viewId]!;
    expect(new Set(modelSolids(f.model, v).map((x) => x.elementId)).has(a)).toBe(false);
    const shown = revealSolids(f.model, v, modelSolids(f.model, unhiddenView(v)), COLORS);
    const of = (id: string) => shown.filter((x) => x.elementId === id);
    expect(of(a).length).toBeGreaterThan(0);
    expect(of(a).every((x) => x.color === COLORS.hidden && x.opacity > 0.5)).toBe(true);
    expect(of(b).every((x) => x.color === COLORS.ghost && x.opacity < 0.5)).toBe(true);
  });
});
