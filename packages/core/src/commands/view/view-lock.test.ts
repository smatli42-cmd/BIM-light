// Zámek pohledu „přesně podle stylu“ (návrh šablon a pohledů 3.4, nález SP2-1). Každý příkaz s `viewId` je
// buď v tabulce LOCKED (místní úprava vzhledu – zamčený pohled ji odmítne), nebo v EXEMPT s důvodem. Nový
// příkaz s `viewId` test shodí, dokud se nezařadí.
import { describe, expect, it } from 'vitest';
import type { Id } from '../../ids/index.ts';
import { kindsScene } from '../../testing/kinds-scene.ts';
import { categoryLayers } from '../../view/hidden-category.ts';
import { createCoreRegistry } from '../all.ts';

const R = 'navrh-sablony-pohledy 3.4 (nález SP2-1)';

function scene() {
  const f = kindsScene();
  const [viewId = ''] = f.run('view.save', { viewId: f.viewId, name: 'Uložený' });
  const [comboId = ''] = f.run('layerCombination.create', { name: 'Kombinace', viewId });
  const layerId = Object.values(f.model.display.layers).find((l) => l.kind !== 'annotation')!.id;
  f.run('view.setLayerState', { viewId: f.viewId, layerId, visible: false });
  return { f, viewId, comboId, layerId };
}
type Scene = ReturnType<typeof scene>;
const aWall = (s: Scene) => Object.values(s.f.model.elements).find((e) => e.category === 'wall')!.id;

const LOCKED: Record<string, (s: Scene) => object> = {
  'display.setItems': (s) => ({ viewId: s.viewId, items: {} }),
  'display.resetItems': (s) => ({ viewId: s.viewId }),
  'view.setParts': (s) => ({ viewId: s.viewId, parts: {} }),
  'view.setLayerState': (s) => ({ viewId: s.viewId, layerId: s.layerId, visible: false }),
  'view.setLayerStates': (s) => ({ viewId: s.viewId, states: { [s.layerId]: { visible: false } } }),
  'view.setDetail': (s) => ({ viewId: s.viewId, detail: 'coarse' }),
  'view.setOverrideCombination': (s) => ({ viewId: s.viewId, combinationId: null }),
  'view.setLayerCombination': (s) => ({ viewId: s.viewId, combinationId: s.comboId }),
  'view.setPhaseFilter': (s) => ({ viewId: s.viewId, filterId: null }),
  'view.loadSettings': (s) => ({ viewId: s.viewId, fromViewId: s.f.viewId }),
  'view.setRules': (s) => ({ viewId: s.viewId, ruleIds: [] }),
  'view.hideCategoryOf': (s) => ({ viewId: s.viewId, elementIds: [aWall(s)] }),
  'view.unhideCategories': (s) => {
    const styleId = s.f.model.views[s.viewId]!.styleId;
    s.f.run('style.hideCategoryOf', { styleId, elementIds: [aWall(s)], viewId: s.viewId });
    return { viewId: s.viewId, layerIds: categoryLayers(s.f.model, [aWall(s)]) };
  },
};

/** Proč zámek příkazu nebrání. */
const CONTENT = 'obsah a data pohledu (skrytí prvků, kóty, popisky, kresba), ne nastavení vzhledu';
const VIEW = 'vlastnost pohledu mimo styl (název, měřítko, rovina řezu, styl, aktivní skupina anotací)';
const EXEMPT: Record<string, string> = {
  'view.hideElements': CONTENT,
  'view.unhideElements': CONTENT,
  'style.hideFromView': CONTENT,
  'view.hideLine': CONTENT,
  'view.unhideLines': CONTENT,
  'view.hideTemporary': CONTENT,
  'view.isolateTemporary': CONTENT,
  'view.resetTemporary': CONTENT,
  'view.setHiddenParts': CONTENT,
  'element.setGraphicOverride': 'přepis u jednoho prvku jako v Revitu – šablona pohledu ho nezakazuje',
  'dimension.create': CONTENT,
  'dimension.createSet': CONTENT,
  'fixture.dimension': CONTENT,
  'dimension.wholeWall': CONTENT,
  'dimension.openings': CONTENT,
  'planLevelDim.create': CONTENT,
  'stair.dimension': CONTENT,
  'wallTag.create': CONTENT,
  'wallTag.tagAll': CONTENT,
  'draft.alignBaseline': CONTENT,
  'symbol.explode': CONTENT,
  'view.save': 'z pohledu jen čte',
  'view.rename': VIEW,
  'view.delete': VIEW,
  'view.setScale': VIEW,
  'view.setCutPlane': VIEW,
  'view.setStyle': VIEW,
  'view.setActiveAnnotationLayer': VIEW,
  'view.setLock': 'zámek sám',
  'view.resetToStyle': 'ruší úpravy – zamčený pohled žádné nemá',
  'view.resetOverrides': 'ruší úpravy – zamčený pohled žádné nemá',
  'style.saveFromView': 'z pohledu jen čte',
  'style.hideCategoryOf': 'mění sadu; zamčený pohled vlastní stav vrstev nemá, změní se s ní',
  'style.applyViewOverrides': 'přesouvá úpravy do stylu – zamčený pohled žádné nemá',
  'layerCombination.create': 'z pohledu jen čte',
  'layerCombination.save': 'z pohledu jen čte',
  'ceiling.createSheet': 'zakládá výkres',
  'situace.createSheet': 'zakládá výkres',
  'situace.moveNumber': CONTENT,
  'situace.setBackdrops': CONTENT,
  'situace.setFrame': CONTENT,
  'situace.applyPreset': 'předvolba přepíše položky vzhledu',
  'site.addBackdrop': CONTENT,
  'site.setCadastre': CONTENT,
  'site.setNames': CONTENT,
  'site.addUtility': CONTENT,
};

const withViewId = createCoreRegistry()
  .toolDescriptions()
  .filter((t) => !t.readOnly && !t.name.startsWith('view3d.'))
  .filter((t) => (t.inputSchema.oneOf ?? [t.inputSchema]).some((s) => s.properties?.['viewId']))
  .map((t) => t.name);

describe(`${R}: zámek pohledu`, () => {
  it(`${R}: každý příkaz s viewId (mimo 3D pohledy) je zařazený`, () => {
    const listed = [...Object.keys(LOCKED), ...Object.keys(EXEMPT)];
    expect(withViewId.filter((n) => !listed.includes(n))).toEqual([]);
    expect(listed.filter((n) => !withViewId.includes(n))).toEqual([]);
  });

  it.each(Object.keys(LOCKED))(`${R}: %s – odemčený pohled upraví, zamčený odmítne`, (name) => {
    const s = scene();
    const params = LOCKED[name]!(s);
    s.f.run(name, params);
    s.f.run('view.setLock', { viewId: s.viewId, locked: true, onConflict: 'reset' });
    const before = s.f.model.views[s.viewId as Id];
    expect(() => s.f.run(name, params)).toThrow(/zamčený/);
    expect(s.f.model.views[s.viewId as Id]).toBe(before);
  });

  it(`${R}: view.copyOverrides do zamčeného pohledu odmítne`, () => {
    const s = scene();
    s.f.run('view.setLock', { viewId: s.viewId, locked: true, onConflict: 'reset' });
    const params = { fromViewId: s.f.viewId, toViewIds: [s.viewId] };
    expect(() => s.f.run('view.copyOverrides', params)).toThrow(/zamčený/);
  });
});
