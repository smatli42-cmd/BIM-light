// Sada aktivního okna (rozhodnutí uživatele 2027-01-01): pohled s jinou kombinací vrstev než jeho sada má úpravu, kterou
// jde vrátit, přenést, uložit do stylu a se kterou počítá zámek.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { viewDiff } from './diff.ts';

const R = 'koncepce-rozhrani 4 (sada okna 2027-01-01) / jiné Vrstvy než v sadě';
const PART = ['layerCombination:layers'];

function scene() {
  const f = kindsScene();
  const styles = Object.values(f.model.display.styles);
  const studie = styles.find((s) => s.name === 'Studie')!;
  const projekt = styles.find((s) => s.name === 'Projekt')!;
  const [viewId = ''] = f.run('view.save', { viewId: f.viewId, name: 'Uložený' });
  f.run('view.setStyle', { viewId, styleId: projekt.id });
  const use = (combinationId: Id | null, id = viewId) =>
    f.run('view.setLayerCombination', { viewId: id, combinationId });
  const view = (id = viewId) => f.model.views[id]!;
  const diff = (id = viewId) => viewDiff(f.model.display, view(id));
  return { f, studie, projekt, viewId, use, view, diff };
}

describe(R, () => {
  it(`${R}: je v seznamu úprav; kombinace samé sady ne`, () => {
    const { use, diff, studie, projekt } = scene();
    use(projekt.layerCombinationId);
    expect(diff()).toEqual([]);
    use(studie.layerCombinationId);
    expect(diff().map((e) => [e.id, e.label])).toEqual([[PART[0], 'Kombinace vrstev Studie']]);
  });

  it(`${R}: ↺ i Vrátit vše vrátí vrstvy sady`, () => {
    const { f, use, diff, view, viewId, studie } = scene();
    use(studie.layerCombinationId);
    f.run('view.resetOverrides', { viewId, ids: PART });
    expect(view().layerCombinationId).toBeNull();
    use(studie.layerCombinationId);
    f.run('view.resetToStyle', { viewId });
    expect(diff()).toEqual([]);
  });

  it(`${R}: přenos na jiný pohled`, () => {
    const { f, use, diff, viewId, studie } = scene();
    use(studie.layerCombinationId);
    const [other = ''] = f.run('view.save', { viewId, name: 'Druhý' });
    f.run('view.resetToStyle', { viewId: other });
    f.run('view.copyOverrides', { fromViewId: viewId, toViewIds: [other] });
    expect(diff(other).map((e) => e.id)).toEqual(PART);
  });

  it(`${R}: uložení do stylu přepíše stavy vrstev stylu, kombinace jiné sady zůstane`, () => {
    const { f, use, diff, view, viewId, studie, projekt } = scene();
    const layerId = f.layer('Nábytek');
    const grey = { [f.layer('Desky')]: { mode: 'halftone' } };
    f.run('layerCombination.setStates', { combinationId: studie.layerCombinationId, states: grey });
    use(studie.layerCombinationId);
    const was = f.model.display.layerCombinations[studie.layerCombinationId];
    f.run('view.setLayerState', { viewId, layerId, mode: 'hidden' });
    f.run('style.applyViewOverrides', { viewId });
    const d = f.model.display;
    expect(d.styles[projekt.id]!.layerCombinationId).toBe(projekt.layerCombinationId);
    const states = d.layerCombinations[projekt.layerCombinationId]!.states;
    expect([states[layerId]?.visible, states[f.layer('Desky')]?.halftone]).toEqual([false, true]);
    expect(d.layerCombinations[studie.layerCombinationId]).toEqual(was);
    expect([view().layerCombinationId ?? null, diff()]).toEqual([null, []]);
  });

  it(`${R}: zámek se na ně zeptá a zamčený pohled má vrstvy sady`, () => {
    const { f, use, view, viewId, studie } = scene();
    use(studie.layerCombinationId);
    expect(() => f.run('view.setLock', { viewId, locked: true })).toThrow(/1 úprav/);
    f.run('view.setLock', { viewId, locked: true, onConflict: 'reset' });
    expect([view().locked, view().layerCombinationId]).toEqual([true, null]);
  });

  it(`${R}: přepnutí sady vlastní kombinaci zruší a řekne to`, () => {
    const { f, use, viewId, studie } = scene();
    const [id = ''] = f.run('layerCombination.create', { name: 'Moje vrstvy', viewId });
    use(id);
    const r = f.editor.execute('view.setStyle', { viewId, styleId: studie.id });
    expect(JSON.stringify(r)).toContain('Kombinace vrstev Moje vrstvy se zrušila');
  });

  it(`${R}: Vrátit ke stylu jde i u řezu a 3D pohledu`, () => {
    const { f, studie } = scene();
    const v3 = Object.keys(f.model.views3d)[0]!;
    const [own = ''] = f.run('layerCombination.create', { name: 'Jen pro 3D', viewId: v3 });
    expect(f.model.views3d[v3]!.layerCombinationId).toBe(own);
    f.run('view.resetToStyle', { viewId: v3 });
    expect(f.model.views3d[v3]!.layerCombinationId).toBeNull();
    const [sec = ''] = f.run('section.create', {
      start: { x: -1000, y: 1000 },
      end: { x: 5000, y: 1000 },
      styleId: studie.id,
    });
    f.run('view.setRules', { viewId: sec, ruleIds: Object.keys(f.model.display.rules).slice(0, 1) });
    f.run('view.resetToStyle', { viewId: sec });
    expect(viewDiff(f.model.display, f.model.sections[sec]!)).toEqual([]);
  });
});
