import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';
import { layerCombinationOf, layerState } from '../../view/effective.ts';

const P = 'navrh-hladiny-kategorie H1b / pokyn uživatele 2026-12-13';

function scene() {
  const f = fixture();
  const view = () => f.model.views[f.viewId]!;
  const byKey = (key: string) => Object.values(f.model.display.layers).find((l) => l.key === key)!.id;
  const styles = () => Object.values(f.model.display.styles).map((s) => `${s.id}:${s.layerCombinationId}`);
  return { f, view, byKey, styles };
}

describe(`${P}: kombinace vrstev nezávislé na stylech`, () => {
  it(`${P}: Uložit jako… založí kombinaci ze stavu pohledu, pohled ji používá, styly se nemění`, () => {
    const { f, view, byKey, styles } = scene();
    const before = styles();
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('slabs'), mode: 'halftone' });
    const [id] = f.run('layerCombination.create', { name: 'Kontrola desek', viewId: f.viewId });
    expect(styles()).toEqual(before);
    expect(view().layerCombinationId).toBe(id);
    expect(view().local.layerStates).toBeUndefined();
    expect(layerState(f.model.display, view(), byKey('slabs')).halftone).toBe(true);
    f.editor.undo();
    expect(f.model.display.layerCombinations[id!]).toBeUndefined();
  });

  it(`${P}: přepsat, přejmenovat, smazat; výchozí kombinaci stylu smazat nejde`, () => {
    const { f, view, byKey } = scene();
    const [id] = f.run('layerCombination.create', { name: 'Půdorys bez nábytku', viewId: f.viewId });
    f.run('view.setLayerState', { viewId: f.viewId, layerId: byKey('furniture'), mode: 'hidden' });
    f.run('layerCombination.save', { combinationId: id, viewId: f.viewId });
    expect(f.model.display.layerCombinations[id!]!.states[byKey('furniture')]?.visible).toBe(false);
    expect(view().local.layerStates).toBeUndefined();
    f.run('layerCombination.rename', { combinationId: id, name: 'Bez nábytku' });
    expect(f.model.display.layerCombinations[id!]!.name).toBe('Bez nábytku');
    expect(f.editor.execute('layerCombination.rename', { combinationId: id, name: 'Studie' }).ok).toBe(false);
    const own = layerCombinationOf(f.model.display, { ...view(), layerCombinationId: null })!;
    expect(f.editor.execute('layerCombination.delete', { combinationId: own.id }).ok).toBe(false);
    f.run('layerCombination.delete', { combinationId: id });
    expect(view().layerCombinationId).toBeNull();
  });

  it(`${P}: přepnutí stylu vrátí výchozí kombinaci stylu (Elektro šedí stavbu)`, () => {
    const { f, view, byKey } = scene();
    const [id] = f.run('layerCombination.create', { name: 'Vše', viewId: f.viewId });
    expect(view().layerCombinationId).toBe(id);
    const electro = Object.values(f.model.display.styles).find((s) => s.name === 'Elektro')!;
    f.run('view.setStyle', { viewId: f.viewId, styleId: electro.id });
    expect(view().layerCombinationId).toBeNull();
    expect(layerState(f.model.display, view(), byKey('walls')).halftone).toBe(true);
  });
});
