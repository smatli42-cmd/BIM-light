// Návrh šablon a pohledů 2 (etapa SP1): styl jako úplná sada – předlohy, duplikace s vlastními kombinacemi,
// přejmenování, smazání s náhradou, vlastnosti stylu, pořadí a skrytí v přepínači, úprava kombinace vrstev.
import { describe, expect, it } from 'vitest';
import { switcherStyles, orderedStyles } from '../../style/sets.ts';
import { fixture } from '../../testing/fixture.ts';
import { layerState, phaseFilterOf, PHASE_ALL } from '../../view/effective.ts';

const K = 'navrh-sablony-pohledy';
const names = (f: ReturnType<typeof fixture>) => orderedStyles(f.model.display).map((s) => s.name);

describe(`${K} / část 2: Studie, Projekt, Elektro a vlastní styly`, () => {
  it(`${K} / část 2.1: nový projekt má styly v pořadí s předlohou a výchozí fází „vše“`, () => {
    const f = fixture();
    expect(names(f)).toEqual(['Studie', 'Projekt', 'Elektro', 'Nábytek']);
    const presets = orderedStyles(f.model.display).map((s) => [s.presetOf, s.order, s.phaseFilterId]);
    expect(presets).toEqual([
      ['study', 0, null],
      ['project', 1, null],
      ['electro', 2, null],
      // Sada Nábytek (STAV-interier 5) – bez tovární předlohy nového stylu.
      [null, 3, null],
    ]);
  });

  it(`${K} / část 2.2: nový styl z předlohy Projekt má vrstvy podle předlohy a je v přepínači poslední`, () => {
    const f = fixture();
    const [id] = f.run('style.create', { name: 'Pro statika', preset: 'project' });
    const style = f.model.display.styles[id as string]!;
    expect(style).toMatchObject({ presetOf: 'project', detail: 'medium', defaultScale: 50, order: 4 });
    const combo = f.model.display.layerCombinations[style.layerCombinationId]!;
    expect(combo.name).toBe('Pro statika');
    expect(combo.states[f.layer('Kóty a popisky – DSP a PPS')]?.visible).toBe(true);
    expect(combo.states[f.layer('Kóty a popisky – studie')]?.visible).toBe(false);
    expect(combo.states[f.layer('Elektro')]?.visible).toBe(false);
    expect(names(f).at(-1)).toBe('Pro statika');
  });

  it(`${K} / část 2.2: předloha Elektro a prázdná`, () => {
    const f = fixture();
    const [e] = f.run('style.create', { name: 'Slaboproud', preset: 'electro' });
    const el = f.model.display.styles[e as string]!;
    expect(el.overrideCombinationId).toBe(f.model.display.styles[f.style('Elektro')]!.overrideCombinationId);
    expect(
      f.model.display.layerCombinations[el.layerCombinationId]!.states[f.layer('Elektro')]?.visible,
    ).toBe(true);
    const [p] = f.run('style.create', { name: 'Vše', preset: 'empty' });
    const empty = f.model.display.styles[p as string]!;
    expect(empty.presetOf).toBeNull();
    const states = Object.values(f.model.display.layerCombinations[empty.layerCombinationId]!.states);
    expect(states.every((s) => s.visible)).toBe(true);
  });

  it(`${K} / část 2.2: style.create chce buď fromStyleId, nebo preset`, () => {
    const f = fixture();
    expect(() => f.run('style.create', { name: 'X' })).toThrow(/fromStyleId|preset/);
    expect(() =>
      f.run('style.create', { name: 'X', preset: 'study', fromStyleId: f.style('Studie') }),
    ).toThrow();
  });

  it(`${K} / část 2.2: duplikát má vlastní kombinace – úprava kopie nezmění původní styl`, () => {
    const f = fixture();
    const [id, lc] = f.run('style.duplicate', { styleId: f.style('Projekt') });
    const copy = f.model.display.styles[id as string]!;
    expect(copy.name).toBe('Projekt (kopie)');
    expect(copy.layerCombinationId).toBe(lc);
    const project = f.model.display.styles[f.style('Projekt')]!;
    expect(copy.overrideCombinationId).not.toBe(project.overrideCombinationId);
    const nab = f.layer('Nábytek');
    f.run('layerCombination.setStates', { combinationId: lc, states: { [nab]: { visible: false } } });
    expect(f.model.display.layerCombinations[project.layerCombinationId]!.states[nab]?.visible).toBe(true);
    const [shared] = f.run('style.duplicate', {
      styleId: f.style('Projekt'),
      name: 'Sdílený',
      shareCombinations: true,
    });
    expect(f.model.display.styles[shared as string]!.layerCombinationId).toBe(project.layerCombinationId);
  });

  it(`${K} / část 2.2: přejmenování vezme s sebou vlastní kombinaci, sdílenou ne`, () => {
    const f = fixture();
    const [id, lc] = f.run('style.duplicate', { styleId: f.style('Projekt'), name: 'Statika' });
    f.run('style.rename', { styleId: id, name: 'Pro statika' });
    expect(f.model.display.layerCombinations[lc as string]!.name).toBe('Pro statika');
    expect(() => f.run('style.rename', { styleId: id, name: '  ' })).toThrow(/název/);
  });

  it(`${K} / část 2.2: smazání s náhradou – pohledy přejdou i s úpravami, vlastní kombinace zmizí, Zpět vrátí`, () => {
    const f = fixture();
    const [id, lc, oc] = f.run('style.duplicate', { styleId: f.style('Projekt'), name: 'Pro statika' });
    f.run('view.setStyle', { viewId: f.viewId, styleId: id });
    f.run('view.setDetail', { viewId: f.viewId, detail: 'fine' });
    f.run('style.delete', { styleId: id, replaceWith: f.style('Studie') });
    expect(f.model.display.styles[id as string]).toBeUndefined();
    expect(f.model.views[f.viewId]).toMatchObject({ styleId: f.style('Studie'), local: { detail: 'fine' } });
    expect(f.model.display.layerCombinations[lc as string]).toBeUndefined();
    expect(f.model.display.overrideCombinations[oc as string]).toBeUndefined();
    expect(orderedStyles(f.model.display).map((s) => s.order)).toEqual([0, 1, 2, 3]);
    f.editor.undo();
    expect(f.model.views[f.viewId]?.styleId).toBe(id);
  });

  it(`${K} / část 2.2: smazání nechá sdílené kombinace; náhrada musí být jiný styl; poslední styl smazat nejde`, () => {
    const f = fixture();
    const project = f.model.display.styles[f.style('Projekt')]!;
    f.run('style.delete', { styleId: f.style('Projekt'), replaceWith: f.style('Studie') });
    expect(f.model.display.overrideCombinations[project.overrideCombinationId]).toBeDefined();
    expect(() =>
      f.run('style.delete', { styleId: f.style('Studie'), replaceWith: f.style('Studie') }),
    ).toThrow(/jiný/);
    f.run('style.delete', { styleId: f.style('Elektro'), replaceWith: f.style('Studie') });
    f.run('style.delete', { styleId: f.style('Nábytek'), replaceWith: f.style('Studie') });
    expect(() => f.run('style.delete', { styleId: f.style('Studie'), replaceWith: 'x' })).toThrow(/Poslední/);
  });
});

describe(`${K} / část 2.1 a 2.3: vlastnosti stylu`, () => {
  it(`${K} / část 2.3: setOptions mění předlohu, měřítko, kombinace a skupinu anotací`, () => {
    const f = fixture();
    const studie = f.style('Studie');
    const project = f.model.display.styles[f.style('Projekt')]!;
    f.run('style.setOptions', {
      styleId: studie,
      detail: 'fine',
      defaultScale: 200,
      layerCombinationId: project.layerCombinationId,
      defaultAnnotationLayerId: f.layer('Kóty a popisky – PPS'),
    });
    expect(f.model.display.styles[studie]).toMatchObject({
      detail: 'fine',
      defaultScale: 200,
      layerCombinationId: project.layerCombinationId,
    });
    expect(() => f.run('style.setOptions', { styleId: studie, layerCombinationId: 'nic' })).toThrow();
    expect(() =>
      f.run('style.setOptions', { styleId: studie, defaultAnnotationLayerId: f.layer('Nábytek') }),
    ).toThrow();
  });

  it(`${K} / část 2.1: pořadí a skrytí v přepínači sad; poslední viditelný styl skrýt nejde`, () => {
    const f = fixture();
    f.run('style.setOptions', { styleId: f.style('Elektro'), order: 0 });
    expect(names(f)).toEqual(['Elektro', 'Studie', 'Projekt', 'Nábytek']);
    f.run('style.setOptions', { styleId: f.style('Studie'), hidden: true });
    expect(switcherStyles(f.model.display).map((s) => s.name)).toEqual(['Elektro', 'Projekt', 'Nábytek']);
    f.run('style.setOptions', { styleId: f.style('Projekt'), hidden: true });
    f.run('style.setOptions', { styleId: f.style('Nábytek'), hidden: true });
    expect(() => f.run('style.setOptions', { styleId: f.style('Elektro'), hidden: true })).toThrow(
      /přepínači/,
    );
  });

  it(`${K} / část 2.1: výchozí filtr rekonstrukce stylu platí v pohledu, pohled ho smí přepsat i na „vše“`, () => {
    const f = fixture();
    const phase = Object.values(f.model.display.overrideCombinations).find((c) => c.phase)!;
    const view = () => f.model.views[f.viewId]!;
    f.run('style.setOptions', { styleId: view().styleId, phaseFilterId: phase.id });
    expect(phaseFilterOf(f.model.display, view())).toBe(phase.id);
    f.run('view.setPhaseFilter', { viewId: f.viewId, filterId: PHASE_ALL });
    expect(phaseFilterOf(f.model.display, view())).toBeNull();
    f.run('view.setPhaseFilter', { viewId: f.viewId, filterId: null });
    expect(phaseFilterOf(f.model.display, view())).toBe(phase.id);
    expect(() => f.run('style.setOptions', { styleId: view().styleId, phaseFilterId: 'nic' })).toThrow();
  });

  it(`${K} / část 2.3: úprava kombinace vrstev změní všechny pohledy stylu, místní úprava pohledu zůstane`, () => {
    const f = fixture();
    const style = f.model.display.styles[f.model.views[f.viewId]!.styleId]!;
    const nab = f.layer('Nábytek');
    const roofs = f.layer('Střechy');
    f.run('view.setLayerState', { viewId: f.viewId, layerId: roofs, visible: false });
    f.run('layerCombination.setStates', {
      combinationId: style.layerCombinationId,
      states: { [nab]: { visible: false }, [roofs]: { visible: true } },
    });
    const v = f.model.views[f.viewId]!;
    expect(layerState(f.model.display, v, nab).visible).toBe(false);
    expect(layerState(f.model.display, v, roofs).visible).toBe(false);
  });
});
