import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { treeLayerState } from '../view/effective.ts';
import { viewDiff } from '../view/diff.ts';
import { elementFacts } from './conditions.ts';
import { resolveGraphics } from './graphics.ts';
import { halftoneEffect, modeOf, patchLayerState } from './layer-mode.ts';

const P = 'navrh-hladiny-kategorie H1b';

function wallScene() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(4000, 0));
  const view = () => f.model.views[f.viewId]!;
  const graphics = () => {
    const el = f.model.elements[wallId]!;
    return resolveGraphics(f.model.display, view(), elementFacts(f.model, el));
  };
  const byKey = (key: string) => Object.values(f.model.display.layers).find((l) => l.key === key)!.id;
  return { f, wallId, view, graphics, byKey };
}

describe(`${P}: stav vrstvy Normální / Šedá / Skrytá`, () => {
  it(`${P} / Revit Halftone: šedá prolne barvu s bílou, pero zůstane`, () => {
    expect(halftoneEffect({ lineColor: '#000000', fillColor: '#808080' }, { blend: 50 })).toEqual({
      lineColor: '#808080',
      fillColor: '#c0c0c0',
    });
    const { f, graphics, byKey } = wallScene();
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const before = graphics().effect;
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('walls'), mode: 'halftone' });
    const g = graphics();
    expect(g.effect.lineColor).not.toBe(before.lineColor);
    expect(g.effect.cutPen).toBe(before.cutPen);
    expect(g.why.lineColor.source).toBe('vrstva Stěny a sloupy – šedá (úprava pohledu)');
    expect(g.why.lineColor.level).toBe(4);
  });

  it(`${P}: šedý rodič zešedne podkategorii, skrytí přebije šedou`, () => {
    const { f, view, byKey } = wallScene();
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('walls'), mode: 'halftone' });
    expect(modeOf(treeLayerState(f.model.display, view(), byKey('walls.columns')))).toBe('halftone');
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('walls.columns'), mode: 'hidden' });
    expect(modeOf(treeLayerState(f.model.display, view(), byKey('walls.columns')))).toBe('hidden');
    expect(viewDiff(f.model.display, view()).map((e) => e.label)).toContain('Stěny a sloupy šedě');
  });

  it(`${P}: oko (visible) šedou nezapomene, mode ji nastaví i zruší`, () => {
    const grey = patchLayerState({ visible: true, locked: false }, { mode: 'halftone' });
    expect(grey).toEqual({ visible: true, locked: false, halftone: true });
    const hidden = patchLayerState(grey, { visible: false });
    expect(modeOf(hidden)).toBe('hidden');
    expect(modeOf(patchLayerState(hidden, { visible: true }))).toBe('halftone');
    expect(patchLayerState(grey, { mode: 'normal' })).toEqual({ visible: true, locked: false });
  });

  it(`${P}: Elektro – stavba šedá stavem vrstev kombinace, ne pravidlem; „proč“ ukáže vrstvu`, () => {
    const { f, graphics, byKey } = wallScene();
    const d = f.model.display;
    const electro = Object.values(d.styles).find((s) => s.name === 'Elektro')!;
    expect(d.overrideCombinations[electro.overrideCombinationId]?.ruleIds).toEqual([]);
    const states = d.layerCombinations[electro.layerCombinationId]!.states;
    expect(states[byKey('walls')]?.halftone).toBe(true);
    expect(states[byKey('ann')]?.halftone).toBe(true);
    expect(states[byKey('rooms')]?.halftone).toBeUndefined();
    f.run('view.setStyle', { viewId: f.viewId, styleId: electro.id });
    const g = graphics();
    expect(g.effect).toMatchObject({ lineColor: '#9a9a9a', fillColor: '#ececec', hatch: 'none', cutPen: 3 });
    expect(g.why.lineColor).toMatchObject({
      level: 2,
      source: 'vrstva Stěny a sloupy – šedá (kombinace vrstev stylu)',
    });
  });

  it(`${P}: Nábytek – stavba a značky řezů šedé, nábytek, kóty a texty ne`, () => {
    const { f, byKey } = wallScene();
    const d = f.model.display;
    const furniture = Object.values(d.styles).find((s) => s.name === 'Nábytek')!;
    const states = d.layerCombinations[furniture.layerCombinationId]!.states;
    expect(states[byKey('walls')]?.halftone).toBe(true);
    expect(states[byKey('ann.sectionMarks')]?.halftone).toBe(true);
    for (const key of ['furniture', 'rooms', 'ann', 'ann.dimensions'])
      expect(states[byKey(key)]?.halftone, key).toBeUndefined();
    expect(furniture.halftone?.effect).toMatchObject({ lineColor: '#7a7a7a', cutPen: 2 });
  });

  it(`${P} / kontrola rozdílu: zámek šedé vrstvy v pohledu nechá šedou na patře stylu`, () => {
    const { f, graphics, byKey } = wallScene();
    const electro = Object.values(f.model.display.styles).find((s) => s.name === 'Elektro')!;
    f.run('view.setStyle', { viewId: f.viewId, styleId: electro.id });
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('walls'), locked: true });
    expect(graphics().why.lineColor).toMatchObject({
      level: 2,
      source: 'vrstva Stěny a sloupy – šedá (kombinace vrstev stylu)',
    });
  });

  it(`${P}: kombinace vrstev (layerCombination.setStates) přijme mode, neznámý stav odmítne`, () => {
    const { f, byKey } = wallScene();
    const combo = Object.values(f.model.display.layerCombinations)[0]!;
    f.run('layerCombination.setStates', {
      combinationId: combo.id,
      states: { [byKey('slabs')]: { mode: 'halftone' } },
    });
    expect(f.model.display.layerCombinations[combo.id]!.states[byKey('slabs')]?.halftone).toBe(true);
    const r = f.editor.execute('layerCombination.setStates', {
      combinationId: combo.id,
      states: { [byKey('slabs')]: { mode: 'grey' } },
    });
    expect(r.ok).toBe(false);
  });
});
