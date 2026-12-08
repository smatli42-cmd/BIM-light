// Návrh šablon a pohledů 3.2–3.4 (SP2), nálezy kontroly rozdílu: úpravy celého pohledu (fáze, kombinace
// přepisů) při vrácení a přenosu, pořadí více pravidel v Uložit do stylu, pravidlo u pohledu s vlastní
// kombinací přepisů, vrstva bez kombinace stylu se neztratí, odemknutí a hromadné zamknutí.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { viewDiff } from './diff.ts';
import { entriesToStyle } from './overrides.ts';

const K = 'navrh-sablony-pohledy';

function setup() {
  const f = fixture();
  const view = (name: string) =>
    f.run('view.create', { storeyId: f.storeyId, styleId: f.style('Projekt'), name })[0] as string;
  const rule = (name: string) =>
    f.run('rule.create', {
      name,
      conditions: [{ property: 'category', op: 'eq', value: 'wall' }],
      effect: { lineColor: '#123456' },
    })[0] as string;
  return { f, a: view('A'), b: view('B'), rule };
}

const ids = (f: Fixture, id: string) => viewDiff(f.model.display, f.model.views[id]!).map((e) => e.id);
const phase = (f: Fixture) => Object.values(f.model.display.overrideCombinations).find((c) => c.phase)!.id;
const otherCombo = (f: Fixture) => {
  const own = f.model.display.styles[f.style('Projekt')]!.overrideCombinationId;
  return Object.values(f.model.display.overrideCombinations).find((c) => !c.phase && c.id !== own)!.id;
};

describe(`${K} / část 3.3: úpravy celého pohledu a pravidla – kontrola rozdílu SP2`, () => {
  it(`${K} / část 3.3: fáze a kombinace přepisů jdou přenést i vrátit jednotlivě`, () => {
    const { f, a, b } = setup();
    f.run('view.setPhaseFilter', { viewId: a, filterId: phase(f) });
    f.run('view.setOverrideCombination', { viewId: a, combinationId: otherCombo(f) });
    expect(ids(f, a)).toEqual(['overrideCombination:combo', 'phase:phase']);
    f.run('view.copyOverrides', { fromViewId: a, toViewIds: [b] });
    expect(f.model.views[b]).toMatchObject({
      phaseFilterId: phase(f),
      local: { overrideCombinationId: otherCombo(f) },
    });
    f.run('view.resetOverrides', { viewId: b, ids: ['phase:phase'] });
    expect(ids(f, b)).toEqual(['overrideCombination:combo']);
    f.run('view.resetOverrides', { viewId: b, ids: ['overrideCombination:combo'] });
    expect(f.model.views[b]).toMatchObject({ phaseFilterId: null, local: {} });
  });

  it(`${K} / část 3.3: více pravidel jde do stylu v pořadí pohledu, před pravidla stylu`, () => {
    const { f, a, rule } = setup();
    const [r1, r2] = [rule('První'), rule('Druhé')];
    f.run('view.setRules', { viewId: a, ruleIds: [r1, r2] });
    const combo = f.model.display.styles[f.style('Projekt')]!.overrideCombinationId;
    const before = f.model.display.overrideCombinations[combo]!.ruleIds;
    f.run('style.applyViewOverrides', { viewId: a, ids: [`rule:${r2}`, `rule:${r1}`] });
    expect(f.model.display.overrideCombinations[combo]!.ruleIds).toEqual([r1, r2, ...before]);
    expect(ids(f, a)).toEqual([]);
  });

  it(`${K} / část 3.3: pohled s vlastní kombinací přepisů pravidlo ve stylu nevidí – zůstane i v pohledu`, () => {
    const { f, a, rule } = setup();
    const r = rule('Jen tady');
    f.run('view.setOverrideCombination', { viewId: a, combinationId: otherCombo(f) });
    f.run('view.setRules', { viewId: a, ruleIds: [r] });
    f.run('style.applyViewOverrides', { viewId: a, ids: [`rule:${r}`] });
    const combo = f.model.display.styles[f.style('Projekt')]!.overrideCombinationId;
    expect(f.model.display.overrideCombinations[combo]!.ruleIds[0]).toBe(r);
    expect(f.model.views[a]!.local.ruleIds).toEqual([r]);
  });

  it(`${K} / část 3.3: vrstva se nepřenese, když styl nemá kombinaci vrstev – v pohledu zůstane`, () => {
    const { f, a } = setup();
    const layer = Object.keys(f.model.display.layers)[0]!;
    f.run('view.setLayerState', { viewId: a, layerId: layer, visible: false });
    const style = f.model.display.styles[f.style('Projekt')]!;
    const broken = {
      ...f.model.display,
      styles: { ...f.model.display.styles, [style.id]: { ...style, layerCombinationId: 'nic' } },
    };
    const r = entriesToStyle(broken, f.model.views[a]!, [{ part: 'layer', key: layer }]);
    expect(r.view.local.layerStates?.[layer]).toEqual({ visible: false, locked: false });
  });
});

describe(`${K} / část 3.4: zámek – odemknutí a hromadné zamknutí`, () => {
  it(`${K} / část 3.4: odemčený pohled znovu přijme úpravu; hromadně zamknout jde i s úpravou shodnou se stylem`, () => {
    const { f, a, b } = setup();
    f.run('view.setLock', { viewId: a, locked: true });
    f.run('view.setLock', { viewId: a, locked: false });
    f.run('view.setDetail', { viewId: a, detail: 'fine' });
    expect(ids(f, a)).toEqual(['detail:detail']);
    f.run('view.setDetail', { viewId: b, detail: f.model.display.styles[f.style('Projekt')]!.detail });
    f.run('view.setMany', { viewIds: [b], locked: true });
    expect(f.model.views[b]).toMatchObject({ locked: true, local: {} });
  });
});
