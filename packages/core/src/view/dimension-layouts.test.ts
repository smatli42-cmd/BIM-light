// Rozložení trvalých kót pohledu z mezipaměti (revize 54-2): po změně modelu musí odpovídat novému modelu.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { layoutDimension } from '../dimension/layout.ts';
import type { Id } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
import { viewDimensionLayouts } from './dimension-layouts.ts';
import type { View } from './types.ts';

const viewOf = (m: Model, id: Id) => m.views[id] as View;
const placed = (m: Model, viewId: Id) => viewDimensionLayouts(m, viewOf(m, viewId));
const ids = (m: Model, viewId: Id) => placed(m, viewId).map((p) => p.dim.id);
/** Kóta přízemí a pohled, ve kterém je vidět. */
function setup() {
  const h = houseEditor();
  const first = placed(h.editor.model, h.viewId)[0];
  if (!first) throw new Error('Ukázkový dům nemá v přízemí kótu');
  return { ...h, dimId: first.dim.id };
}

describe('revize 54-2: rozložení trvalých kót pohledu', { timeout: 60_000 }, () => {
  it('revize 54-2 / a: po příkazu, Zpět a Znovu odpovídá rozložení aktuálnímu modelu', () => {
    const h = setup();
    const m0 = h.editor.model;
    const all = placed(m0, h.viewId);
    // Stejné jako přímý výpočet bez mezipaměti.
    const view = viewOf(m0, h.viewId);
    const paper = viewDimensionSettings(m0.display, view);
    for (const p of all) expect(p.layout).toEqual(layoutDimension(m0, p.dim, view.scale, paper));
    const m1 = h.run('dimension.setLocked', { dimensionId: h.dimId, locked: true });
    expect(placed(m1, h.viewId).find((p) => p.dim.id === h.dimId)?.dim.locked).toBe(true);
    const m2 = h.run('selection.delete', { dimensionIds: [h.dimId] });
    expect(ids(m2, h.viewId)).not.toContain(h.dimId);
    h.editor.undo();
    expect(ids(h.editor.model, h.viewId)).toContain(h.dimId);
    expect(placed(h.editor.model, h.viewId).find((p) => p.dim.id === h.dimId)?.dim.locked).toBe(true);
    h.editor.undo();
    expect(placed(h.editor.model, h.viewId)).toBe(all);
    h.editor.redo();
    h.editor.redo();
    expect(ids(h.editor.model, h.viewId)).not.toContain(h.dimId);
  });

  it('revize 54-2 / b: jiný pohled, jiné měřítko a skrytá skupina anotací dají jiné rozložení', () => {
    const h = setup();
    const m0 = h.editor.model;
    const here = placed(m0, h.viewId);
    expect(ids(m0, h.otherViewId)).not.toContain(h.dimId);
    const view = viewOf(m0, h.viewId);
    const m1 = h.run('view.setScale', { viewId: h.viewId, scale: view.scale === 50 ? 100 : 50 });
    const scaled = placed(m1, h.viewId);
    expect(scaled.map((p) => p.dim.id)).toEqual(here.map((p) => p.dim.id));
    // Mezery a značky jsou na papíře: v jiném měřítku leží číslo jinde.
    expect(scaled.map((p) => p.layout.textAt)).not.toEqual(here.map((p) => p.layout.textAt));
    for (const layerId of Object.keys(m1.display.layers))
      h.run('view.setLayerState', { viewId: h.viewId, layerId, visible: false });
    expect(placed(h.editor.model, h.viewId)).toHaveLength(0);
    expect(placed(m0, h.viewId)).toBe(here);
  });

  it('revize 54-2 / c: opakovaný dotaz nad stejným modelem a pohledem rozložení nepočítá', () => {
    const h = setup();
    const m = h.editor.model;
    placed(m, h.viewId);
    placed(m, h.otherViewId);
    const before = workCounts();
    for (let i = 0; i < 50; i++) {
      placed(m, h.viewId);
      placed(m, h.otherViewId);
    }
    expect(workSince(before).dimensionLayout).toBe(0);
  });
});
