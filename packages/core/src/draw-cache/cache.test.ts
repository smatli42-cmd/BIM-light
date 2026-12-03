import { describe, expect, it } from 'vitest';
import { drawView } from '../view/draw-view.ts';
import { DrawingCache, DRAWING_CACHE_LIMIT, PREVIEW_CACHE_LIMIT, viewDrawingKey } from './cache.ts';
import { houseEditor } from './house.ts';

const ids = (d: { primitives: readonly { source: { elementId?: string } }[] }) =>
  new Set(d.primitives.map((p) => p.source.elementId));

describe('revize 54-1: mezipaměť kresby půdorysu', () => {
  it('revize 54-1 / a: příkaz, který změní model, kresbu přepočítá a nová odpovídá novému modelu', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const before = cache.view(h.editor.model, h.viewId);
    expect(ids(before).has(h.wallId)).toBe(true);
    const next = h.run('selection.delete', { wallIds: [h.wallId] });
    const after = cache.view(next, h.viewId);
    expect(cache.stats.view).toBe(2);
    expect(ids(after).has(h.wallId)).toBe(false);
    expect(after).toEqual(drawView(next, h.viewId));
  });

  it('revize 54-1 / b: Zpět a Znovu vrátí kresbu, která odpovídá modelu po kroku', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const m0 = h.editor.model;
    const d0 = cache.view(m0, h.viewId);
    const m1 = h.run('selection.delete', { wallIds: [h.wallId] });
    cache.view(m1, h.viewId);
    h.editor.undo();
    const undone = cache.view(h.editor.model, h.viewId);
    expect(undone).toEqual(drawView(h.editor.model, h.viewId));
    expect(undone).toEqual(d0);
    expect(ids(undone).has(h.wallId)).toBe(true);
    h.editor.redo();
    const redone = cache.view(h.editor.model, h.viewId);
    expect(redone).toEqual(drawView(h.editor.model, h.viewId));
    expect(ids(redone).has(h.wallId)).toBe(false);
  });

  it('revize 54-1 / c: jiný pohled, podlaží, měřítko, styl a podrobnost kresbu přepočítají', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const viewId = h.viewId;
    const first = cache.view(h.editor.model, viewId);
    const expectRebuilt = (label: string, viewOf = viewId) => {
      const builds = cache.stats.view;
      const d = cache.view(h.editor.model, viewOf);
      expect(cache.stats.view, label).toBe(builds + 1);
      expect(d, label).toEqual(drawView(h.editor.model, viewOf));
      return d;
    };
    // Jiný pohled = jiné podlaží: vlastní kresba, původní zůstává.
    expect(expectRebuilt('jiný pohled', h.otherViewId)).not.toEqual(first);
    const view = () => h.editor.model.views[viewId]!;
    h.run('view.setScale', { viewId, scale: view().scale === 100 ? 50 : 100 });
    expect(expectRebuilt('měřítko').scale).toBe(view().scale);
    const style = Object.values(h.editor.model.display.styles).find((s) => s.id !== view().styleId)!;
    h.run('view.setStyle', { viewId, styleId: style.id });
    expectRebuilt('styl');
    h.run('view.setDetail', { viewId, detail: 'coarse' });
    const coarse = expectRebuilt('podrobnost');
    h.run('view.setDetail', { viewId, detail: 'fine' });
    expect(expectRebuilt('podrobnost jemná')).not.toEqual(coarse);
  });

  it('revize 54-1 / c: skrytí skupiny anotací v pohledu kresbu přepočítá (kóty zmizí)', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const viewId = h.viewId;
    const storeyId = h.editor.model.views[viewId]!.storeyId;
    const layerId = Object.values(h.editor.model.dimensions).find(
      (d) => d.storeyId === storeyId,
    )?.annotationLayerId;
    const dims = (d: { primitives: readonly { source: { dimensionId?: string } }[] }) =>
      d.primitives.filter((p) => p.source.dimensionId).length;
    expect(dims(cache.view(h.editor.model, viewId))).toBeGreaterThan(0);
    h.run('view.setLayerState', { viewId, layerId, visible: false });
    const hidden = cache.view(h.editor.model, viewId);
    expect(cache.stats.view).toBe(2);
    expect(hidden).toEqual(drawView(h.editor.model, viewId));
    expect(dims(hidden)).toBe(0);
  });

  it('revize 54-1 / c: volby okna (průchozí materiál, konstrukční zobrazení) mají vlastní kresbu', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const m = h.editor.model;
    const all = cache.view(m, h.viewId);
    expect(cache.view(m, h.viewId, { mergeMaterials: true, structure: 'all' })).toBe(all);
    const split = cache.view(m, h.viewId, { mergeMaterials: false });
    expect(split).toEqual(drawView(m, h.viewId, { mergeMaterials: false }));
    const core = cache.view(m, h.viewId, { structure: 'core' });
    expect(core).toEqual(drawView(m, h.viewId, { structure: 'core' }));
    expect(core).not.toEqual(all);
    expect(cache.stats.view).toBe(3);
    expect(viewDrawingKey('v')).toBe(viewDrawingKey('v', { mergeMaterials: true, structure: 'all' }));
    expect(viewDrawingKey('v')).not.toBe(viewDrawingKey('w'));
  });

  it('revize 54-1 / d: opakované překreslení stejného modelu a pohledu kresbu nepočítá', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const d = cache.view(h.editor.model, h.viewId);
    for (let i = 0; i < 50; i++) expect(cache.view(h.editor.model, h.viewId)).toBe(d);
    expect(cache.stats).toEqual({ view: 1, section: 0, hits: 50 });
  });

  it('revize 54-1 / e: dvě okna s různými pohledy se neovlivní', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    for (let i = 0; i < 3; i++) {
      expect(cache.view(h.editor.model, h.viewId)).toEqual(drawView(h.editor.model, h.viewId));
      expect(cache.view(h.editor.model, h.otherViewId)).toEqual(drawView(h.editor.model, h.otherViewId));
    }
    expect(cache.stats.view).toBe(2);
    // Změna měřítka jednoho pohledu: obě okna dostanou kresbu nového modelu, druhé se nezmění.
    const other = cache.view(h.editor.model, h.otherViewId);
    h.run('view.setScale', { viewId: h.viewId, scale: 20 });
    expect(cache.view(h.editor.model, h.viewId).scale).toBe(20);
    expect(cache.view(h.editor.model, h.otherViewId)).toEqual(other);
    expect(cache.view(h.editor.model, h.otherViewId)).toEqual(drawView(h.editor.model, h.otherViewId));
  });

  it('revize 54-1 / f: mezipaměť neroste bez omezení (nejdéle nepoužitá kresba vypadne)', () => {
    const h = houseEditor();
    const cache = new DrawingCache({ limit: 3 });
    const real = h.editor.model;
    const models = Array.from({ length: 10 }, () => ({ ...real }));
    for (const m of models) cache.view(m, h.viewId);
    expect(cache.size).toBe(3);
    // Poslední tři jsou hotové, starší se spočítají znovu.
    const builds = cache.stats.view;
    cache.view(models[9]!, h.viewId);
    cache.view(models[7]!, h.viewId);
    expect(cache.stats.view).toBe(builds);
    cache.view(models[0]!, h.viewId);
    expect(cache.stats.view).toBe(builds + 1);
    expect(new DrawingCache().size).toBe(0);
    expect(DRAWING_CACHE_LIMIT).toBeLessThanOrEqual(16);
  });

  it('revize 54-1 / náhledy: zkušební modely nástroje kresbu skutečného modelu nevytlačí', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const real = h.editor.model;
    const d = cache.view(real, h.viewId);
    for (let i = 0; i < PREVIEW_CACHE_LIMIT + 3; i++) cache.view({ ...real }, h.viewId, {}, true);
    expect(cache.size).toBe(1 + PREVIEW_CACHE_LIMIT);
    const builds = cache.stats.view;
    expect(cache.view(real, h.viewId)).toBe(d);
    expect(cache.stats.view).toBe(builds);
  });

  it('revize 54-1: chyba při sestavení se neuloží (další pokus počítá znovu)', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    expect(() => cache.view(h.editor.model, 'neexistuje')).toThrow();
    expect(() => cache.view(h.editor.model, 'neexistuje')).toThrow();
    expect(cache.size).toBe(0);
  });
});
