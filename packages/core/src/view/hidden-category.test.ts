// Skrýt celou kategorii v pohledu nebo v sadě (navrh-hladiny-kategorie 4.7, H3; akceptační list
// docs/STAV-hladiny.md): kategorie = vrstva stromu, jeden mechanismus s panelem Vrstvy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { allItems, itemOf } from '../rules/items.ts';
import { drawSection } from '../section/draw.ts';
import { SolidScene } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { drawView } from './draw-view.ts';
import { layerState } from './effective.ts';
import { categoryLayers, type HiddenCategory } from './hidden-category.ts';

const R = 'navrh-hladiny-kategorie 4.7 (H3)';

function house() {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(5000, 0));
  const b = f.line(vec(5000, 0), vec(5000, 4000));
  const beam = (y: number) =>
    f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'purlin',
      start: { x: 0, y, z: 2500 },
      end: { x: 5000, y, z: 2500 },
    })[0]!;
  const beams = [beam(1000), beam(2000)];
  const [studie, projekt] = [f.style('Studie'), f.style('Projekt')];
  f.run('view.setStyle', { viewId: f.viewId, styleId: studie });
  const view = (styleId: Id) => f.run('view.create', { storeyId: f.storeyId, styleId, name: styleId })[0]!;
  const drawn = (viewId: Id) => {
    const ids = new Set(drawView(f.model, viewId).primitives.map((p) => p.source.elementId));
    return {
      walls: [a, b].filter((id) => ids.has(id)).length,
      beams: beams.filter((id) => ids.has(id)).length,
    };
  };
  const categories = (viewId: Id) =>
    (
      f.editor.query('view.hidden', { viewId }) as { data: { categories: HiddenCategory[] } }
    ).data.categories.map((c) => [c.name, c.by, c.count]);
  return { f, a, b, beam, beams, studie, projekt, view, drawn, categories };
}

describe(R, () => {
  it(`${R} 1: kategorie trámu zmizí jen v tomto pohledu, i nový trám; jeden krok Zpět`, () => {
    const { f, beams, beam, studie, view, drawn, categories } = house();
    const other = view(studie);
    expect(drawn(f.viewId)).toEqual({ walls: 2, beams: 2 });
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds: [beams[0]] });
    const later = beam(3000);
    expect(drawView(f.model, f.viewId).primitives.some((p) => p.source.elementId === later)).toBe(false);
    expect([drawn(f.viewId), drawn(other)]).toEqual([
      { walls: 2, beams: 0 },
      { walls: 2, beams: 2 },
    ]);
    expect(categories(f.viewId)).toEqual([['Krov', 'view', 3]]);
    f.editor.undo();
    f.editor.undo();
    expect(drawn(f.viewId).beams).toBe(2);
  });

  it(`${R} 2: v sadě zmizí ve všech jejích pohledech, i v novém; v Projektu zůstane`, () => {
    const { f, beams, studie, projekt, view, drawn, categories } = house();
    const inProject = view(projekt);
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] });
    expect([drawn(f.viewId).beams, drawn(view(studie)).beams, drawn(inProject).beams]).toEqual([0, 0, 2]);
    expect(categories(f.viewId)).toEqual([['Krov', 'set', 2]]);
    expect(f.editor.execute('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] }).ok).toBe(
      false,
    );
  });

  it(`${R} 1 a 2: šedá kategorie je po skrytí a odkrytí zase šedá, pohled bez zbylé úpravy`, () => {
    const { f, beams, studie } = house();
    const krov = categoryLayers(f.model, beams)[0]!;
    const combo = f.model.display.styles[studie]!.layerCombinationId;
    f.run('layerCombination.setStates', { combinationId: combo, states: { [krov]: { mode: 'halftone' } } });
    const state = () => layerState(f.model.display, f.model.views[f.viewId]!, krov);
    const elementIds = [beams[0]];
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds });
    expect(state().visible).toBe(false);
    f.run('view.unhideCategories', { viewId: f.viewId });
    expect(state()).toMatchObject({ visible: true, halftone: true });
    expect(f.model.views[f.viewId]!.local?.layerStates?.[krov]).toBeUndefined();
    f.run('style.hideCategoryOf', { styleId: studie, elementIds });
    f.run('style.unhideCategories', { styleId: studie, layerIds: [krov] });
    expect(state()).toMatchObject({ visible: true, halftone: true });
  });

  it(`${R} 2: kombinaci sady má výslovně i pohled jiné sady a vlastní pohled – jiný se nezmění, vlastní skryje`, () => {
    const { f, beams, studie, projekt, view, drawn } = house();
    const combo = f.model.display.styles[studie]!.layerCombinationId;
    const [foreign, own] = [view(projekt), view(studie)];
    for (const viewId of [foreign, own]) f.run('view.setLayerCombination', { viewId, combinationId: combo });
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]], viewId: f.viewId });
    expect([drawn(f.viewId).beams, drawn(own).beams, drawn(foreign).beams]).toEqual([0, 0, 2]);
  });

  it(`${R} 8: výkres obkladu – kategorie jde skrýt, dotaz ji vypíše a jde vrátit`, () => {
    const { f, a, b, categories } = house();
    f.line(vec(5000, 4000), vec(0, 4000));
    f.line(vec(0, 4000), vec(0, 0));
    const roomId = f.run('room.create', { storeyId: f.storeyId, point: vec(2500, 2000) })[0]!;
    f.run('roomElevation.create', { roomId });
    const viewId = Object.keys(f.model.roomElevations)[0]!;
    f.run('view.hideCategoryOf', { viewId, elementIds: [a, b] });
    expect(categories(viewId).filter(([, by]) => by === 'view')).toEqual([['Stěny', 'view', 4]]);
    f.run('view.unhideCategories', { viewId });
    expect(categories(viewId).some(([, by]) => by === 'view')).toBe(false);
  });

  it(`${R} 2: kombinaci vrstev sdílenou s jinou sadou si sada zkopíruje, druhá sada se nezmění`, () => {
    const { f, beams, studie, view, drawn } = house();
    const [twin = ''] = f.run('style.duplicate', { styleId: studie, shareCombinations: true });
    const inTwin = view(twin);
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] });
    expect([drawn(f.viewId).beams, drawn(inTwin).beams]).toEqual([0, 2]);
  });

  it(`${R} 2: pohled s vlastní kombinací vrstev, ze kterého se skrývá (viewId), kategorii skryje taky`, () => {
    const { f, beams, studie, drawn, categories } = house();
    f.run('layerCombination.create', { name: 'Moje', viewId: f.viewId });
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] });
    expect(drawn(f.viewId).beams).toBe(2);
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]], viewId: f.viewId });
    expect(drawn(f.viewId).beams).toBe(0);
    expect(categories(f.viewId)).toEqual([['Krov', 'view', 2]]);
  });

  it(`${R} 3: o patro výš: kategorie Stěny a sloupy; zmizí i zdi, trámy zůstanou`, () => {
    const { f, a, drawn, categories } = house();
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds: [a], level: 'parent' });
    expect(drawn(f.viewId)).toEqual({ walls: 0, beams: 2 });
    expect(categories(f.viewId)).toEqual([['Stěny a sloupy', 'view', 2]]);
  });

  it(`${R} 4: Odkrýt v pohledu i v sadě; pohled je zase přesně podle sady`, () => {
    const { f, a, beams, studie, drawn, categories } = house();
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds: [a] });
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] });
    f.run('view.unhideCategories', { viewId: f.viewId });
    expect(f.model.views[f.viewId]?.local.layerStates).toBeUndefined();
    expect(categories(f.viewId)).toEqual([['Krov', 'set', 2]]);
    const layerIds = categoryLayers(f.model, [beams[0]!]);
    f.run('style.unhideCategories', { styleId: studie, layerIds });
    expect([drawn(f.viewId), categories(f.viewId)]).toEqual([{ walls: 2, beams: 2 }, []]);
    expect(f.editor.execute('view.unhideCategories', { viewId: f.viewId }).ok).toBe(false);
  });

  it(`${R} 4: kategorii skrytou sadou jde ukázat jen v jednom pohledu`, () => {
    const { f, beams, studie, view, drawn } = house();
    const other = view(studie);
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: [beams[0]] });
    f.run('view.unhideCategories', { viewId: f.viewId, layerIds: categoryLayers(f.model, beams) });
    expect([drawn(f.viewId).beams, drawn(other).beams]).toEqual([2, 0]);
  });

  it(`${R} 5: zamčený pohled skrytí kategorie odmítne (je to úprava vzhledu), skrytí prvku ne`, () => {
    const { f, beams, studie, view } = house();
    const viewId = view(studie);
    f.run('view.setLock', { viewId, locked: true });
    expect(f.editor.execute('view.hideCategoryOf', { viewId, elementIds: beams }).ok).toBe(false);
    f.run('view.hideElements', { viewId, elementIds: beams });
    // Skrytí v sadě zámku nevadí: pohled je dál přesně podle ní.
    f.run('style.hideCategoryOf', { styleId: studie, elementIds: beams, viewId });
    expect(f.model.views[viewId]?.local).toEqual({});
  });

  it(`${R} 6: stejný typ: skryjí se všechny zdi téhož typu, jiný typ zůstane`, () => {
    const { f, a, b, studie } = house();
    const other = f.line(vec(0, 4000), vec(5000, 4000), { typeId: f.type('Příčka 100') });
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [a], sameType: true });
    expect(f.model.views[f.viewId]?.hiddenElements).toEqual([a, b]);
    f.run('style.hideElements', { styleId: studie, elementIds: [other], sameType: true });
    expect(f.model.setHidden).toEqual({ [studie]: [other] });
  });

  it(`${R} 7: kategorie zmizí i ve 3D, ostatní zůstanou`, () => {
    const { f, a, beams } = house();
    const v3 = Object.values(f.model.views3d)[0]!.id;
    const bodies = () =>
      new Set(new SolidScene().solids(f.model, f.model.views3d[v3]!).map((x) => x.elementId));
    expect([bodies().has(a), bodies().has(beams[0]!)]).toEqual([true, true]);
    f.run('view.hideCategoryOf', { viewId: v3, elementIds: [beams[1]] });
    expect([bodies().has(a), bodies().has(beams[0]!)]).toEqual([true, false]);
    f.run('view.hideCategoryOf', { viewId: v3, elementIds: [a] });
    expect(bodies().has(a)).toBe(false);
    f.run('view.unhideCategories', { viewId: v3 });
    expect([bodies().has(a), bodies().has(beams[0]!)]).toEqual([true, true]);
  });

  it(`${R} 7: každý druh prvku s kategorií zmizí z půdorysu i řezu a v seznamu je, co ho skrývá`, () => {
    const f = kindsScene();
    const draw = (id: Id) =>
      [...drawView(f.model, f.viewId).primitives, ...drawSection(f.model, f.section).primitives].some(
        (p) => p.source.elementId === id || p.source.dimensionId === id,
      );
    const ids = allItems(f.model)
      .map((it) => it.id)
      .filter((id) => categoryLayers(f.model, [id]).length && draw(id));
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) {
      const kind = itemOf(f.model, id)?.kind;
      // Svítidlo v podhledu kreslí i Podhledy (ceiling-fixture/shown.ts): zmizí, až když jsou skryté obě kategorie.
      const ceilings = kind === 'electro' ? allItems(f.model).filter((it) => it.kind === 'ceiling') : [];
      const elementIds = [id, ...ceilings.map((it) => it.id)];
      for (const viewId of [f.viewId, f.section]) {
        const res = f.editor.execute('view.hideCategoryOf', { viewId, elementIds });
        expect(res.ok, `${kind}`).toBe(true);
      }
      expect(draw(id), `${kind}`).toBe(false);
      for (const viewId of [f.viewId, f.section]) f.run('view.unhideCategories', { viewId });
      expect(draw(id), `${kind} zpět`).toBe(true);
      const layer = categoryLayers(f.model, [id])[0]!;
      expect(layerState(f.model.display, f.model.views[f.viewId]!, layer).visible).toBe(true);
    }
  });
});
