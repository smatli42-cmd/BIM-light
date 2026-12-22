import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';
import { drawView } from '../../view/draw-view.ts';
import { layerState } from '../../view/effective.ts';

describe('koncepce-rozhrani / 2 G: vrstvy a průchozí materiál v okně', () => {
  it('kombinace vrstev nastaví stavy vrstev pohledu; null vrátí styl', () => {
    const f = fixture();
    const combo =
      Object.values(f.model.display.layerCombinations)[1] ??
      Object.values(f.model.display.layerCombinations)[0];
    // H1b (pokyn uživatele 2026-12-13): pohled si kombinaci pamatuje, místní úpravy se zruší.
    f.run('view.setLayerState', {
      viewId: f.viewId,
      layerId: Object.keys(combo!.states)[0]!,
      visible: false,
    });
    f.run('view.setLayerCombination', { viewId: f.viewId, combinationId: combo!.id });
    const v = f.model.views[f.viewId]!;
    expect(v.layerCombinationId).toBe(combo!.id);
    expect(v.local.layerStates).toBeUndefined();
    for (const [id, st] of Object.entries(combo!.states))
      expect(layerState(f.model.display, v, id)).toEqual(st);
    f.run('view.setLayerCombination', { viewId: f.viewId, combinationId: null });
    expect(f.model.views[f.viewId]?.layerCombinationId).toBeNull();
  });

  it('hromadná změna vrstev je jeden krok Zpět', () => {
    const f = fixture();
    const ids = Object.keys(f.model.display.layers).slice(0, 2);
    const states = Object.fromEntries(ids.map((id) => [id, { visible: false }]));
    f.run('view.setLayerStates', { viewId: f.viewId, states });
    const v = f.model.views[f.viewId]!;
    expect(ids.every((id) => !layerState(f.model.display, v, id).visible)).toBe(true);
    f.editor.undo();
    const back = f.model.views[f.viewId]!;
    expect(ids.every((id) => layerState(f.model.display, back, id).visible)).toBe(true);
  });

  it('průchozí materiál vypnutý: mezi stěnami stejného materiálu je dělicí čára (Projekt)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(3000, 0));
    f.line(vec(3000, 0), vec(6000, 0), { connections: [{ end: 'start', wallId: a, at: 'ATEND' }] });
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const inner = () =>
      drawView(f.model, f.viewId).primitives.filter(
        (p) => p.kind === 'line' && ['hranice vrstvy', 'dělicí čára'].includes(p.source.role ?? ''),
      ).length;
    expect(inner()).toBe(0);
    f.run('display.setItems', { viewId: f.viewId, items: { 'wall.seam': { visible: true } } });
    expect(inner()).toBeGreaterThan(0);
  });
});
