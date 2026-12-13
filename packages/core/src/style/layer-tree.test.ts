// Strom vrstev H1 (docs/navrh-hladiny-kategorie.md 4.1–4.6) a účel řezů (pokyn uživatele 2026-12-13).
import { describe, expect, it } from 'vitest';
import { FURNITURE_DISPLAY } from '../cabinet/furniture-display.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { categoryState } from '../view/effective.ts';
import { layerForSubject } from './layer-tree.ts';
import { treeLayerId, withLayerTree } from './presets/layer-tree.ts';

const P = 'navrh-hladiny-kategorie';
const U = 'pokyn uživatele 2026-12-13 (účel řezů)';

const styleId = (m: Model, name: string) => Object.values(m.display.styles).find((s) => s.name === name)!.id;
const markShown = (m: Model, viewId: string, sid: string) =>
  drawView(m, viewId).primitives.some((p) => p.source.elementId === sid);

function withSection(purpose?: string) {
  const f = fixture();
  f.line(vec(0, 0), vec(5000, 0));
  const [sid] = f.run('section.create', {
    start: vec(2000, -1000),
    end: vec(2000, 1000),
    ...(purpose && { purpose }),
  });
  return { f, sid: sid as string };
}

describe(P, () => {
  it(`${P} 4.2: Stěny a sloupy mají podkategorie Stěny, Sloupy a Lehké obvodové pláště; stěna patří Stěnám`, () => {
    const d = fixture().model.display;
    const walls = layerForSubject(d, { category: 'wall' })!;
    expect(walls.name).toBe('Stěny');
    expect(d.layers[walls.parentId!]!.name).toBe('Stěny a sloupy');
    expect(layerForSubject(d, { kind: 'cabinet', category: 'furniture' })!.name).toBe('Skříně na míru');
  });

  it(`${P} 4.1: skrytý rodič skryje děti; skrytá podkategorie Stěny nechá sloupy`, () => {
    const f = fixture();
    const v = () => f.model.views[f.viewId]!;
    const parent = layerForSubject(f.model.display, { category: 'wall' })!.parentId!;
    f.run('view.setLayerState', { viewId: f.viewId, layerId: parent, visible: false });
    expect(categoryState(f.model.display, v(), 'wall').visible).toBe(false);
    expect(categoryState(f.model.display, v(), 'column').visible).toBe(false);
    f.run('view.setLayerState', { viewId: f.viewId, layerId: parent, visible: true });
    f.run('view.setLayerState', { viewId: f.viewId, layerId: treeLayerId('walls.walls'), visible: false });
    expect(categoryState(f.model.display, v(), 'wall').visible).toBe(false);
    expect(categoryState(f.model.display, v(), 'column').visible).toBe(true);
  });

  it(`${P} 4.6: nová podkategorie bez stavu v kombinacích je vidět`, () => {
    const f = fixture();
    const d = f.model.display;
    const layer = { id: 'own', name: 'Moje stěny', kind: 'category' as const, categories: ['wall' as const] };
    const parentId = treeLayerId('walls.walls');
    const m = { ...f.model, display: { ...d, layers: { ...d.layers, own: { ...layer, parentId } } } };
    expect(layerForSubject(m.display, { category: 'wall' })!.id).toBe('own');
    expect(categoryState(m.display, m.views[f.viewId]!, 'wall').visible).toBe(true);
  });

  it(`${P} 4.6: stavební značka řezu je vidět ve všech výchozích sadách`, () => {
    const { f, sid } = withSection();
    for (const name of ['Studie', 'Projekt', 'Elektro', 'Nábytek']) {
      f.run('view.setStyle', { viewId: f.viewId, styleId: styleId(f.model, name) });
      expect(markShown(f.model, f.viewId, sid), name).toBe(true);
    }
  });

  it(`${P} 4.4: anotace je vidět, jen když je vidět kategorie Značky řezů i skupina anotací`, () => {
    const { f, sid } = withSection();
    const set = (layerId: string, visible: boolean) =>
      f.run('view.setLayerState', { viewId: f.viewId, layerId, visible });
    set(treeLayerId('ann.sectionMarks'), false);
    expect(markShown(f.model, f.viewId, sid)).toBe(false);
    set(treeLayerId('ann.sectionMarks'), true);
    set('ann-sections', false);
    expect(markShown(f.model, f.viewId, sid)).toBe(false);
    set('ann-sections', true);
    set(treeLayerId('ann.dimensions'), false);
    expect(markShown(f.model, f.viewId, sid)).toBe(true);
  });

  it(`${P} H1 / ${U}: Nábytek skrývá Výškové kóty a řezy zařizovacích předmětů, ostatní sady řezy nábytku`, () => {
    const d = fixture().model.display;
    for (const s of Object.values(d.styles)) {
      const st = (key: string) =>
        d.layerCombinations[s.layerCombinationId]!.states[treeLayerId(key)]?.visible ?? true;
      const furniture = s.id === FURNITURE_DISPLAY.style;
      expect(
        [st('ann.levels'), st('ann.sectionMarks.building'), st('ann.sectionMarks.furniture')],
        s.name,
      ).toEqual(furniture ? [false, true, true] : [true, true, false]);
      expect(st('ann.sectionMarks.fixtures')).toBe(false);
    }
  });

  it(`${P} 4.3: text 2D kresby patří Textům, čára Čarám a šrafám`, () => {
    const d = fixture().model.display;
    expect(layerForSubject(d, { kind: 'draft', shape: 'text' })!.key).toBe('ann.texts');
    expect(layerForSubject(d, { kind: 'draft', shape: 'line' })!.key).toBe('ann.drafting');
    // Anotace nepadne do modelové vrstvy Značky, i když má kategorii symbol.
    expect(layerForSubject(d, { kind: 'section', sectionKind: 'section' })!.key).toBe(
      'ann.sectionMarks.building',
    );
  });

  it(`${P} 4.9: doplnění stromu je idempotentní; Krov zůstává samostatná kategorie (skrytá střecha, krov vidět)`, () => {
    const d = fixture().model.display;
    expect(withLayerTree(d).layers).toEqual(d.layers);
    expect(d.layers['layer-krov']?.parentId).toBeUndefined();
  });
});

describe(U, () => {
  it(`${U}: řez z nábytkové sady není vidět v sadě Projekt, v Nábytku ano`, () => {
    const { f, sid } = withSection('furniture');
    f.run('view.setStyle', { viewId: f.viewId, styleId: styleId(f.model, 'Projekt') });
    expect(markShown(f.model, f.viewId, sid)).toBe(false);
    f.run('view.setStyle', { viewId: f.viewId, styleId: FURNITURE_DISPLAY.style });
    expect(markShown(f.model, f.viewId, sid)).toBe(true);
  });

  it(`${U}: section.setPurpose přesune značku do jiné podkategorie (stavební → nábytek → stavební)`, () => {
    const { f, sid } = withSection();
    f.run('section.setPurpose', { sectionIds: [sid], purpose: 'furniture' });
    expect(f.model.sections[sid]!.purpose).toBe('furniture');
    f.run('view.setStyle', { viewId: f.viewId, styleId: styleId(f.model, 'Projekt') });
    expect(markShown(f.model, f.viewId, sid)).toBe(false);
    f.run('section.setPurpose', { sectionIds: [sid], purpose: 'building' });
    expect(f.model.sections[sid]!.purpose).toBeUndefined();
    expect(markShown(f.model, f.viewId, sid)).toBe(true);
  });

  it(`${U}: sada Nábytek dává novým řezům účel nábytek (vlastnost stylu)`, () => {
    const d = fixture().model.display;
    expect(d.styles[FURNITURE_DISPLAY.style]!.sectionPurpose).toBe('furniture');
    expect(Object.values(d.styles).filter((s) => s.sectionPurpose)).toHaveLength(1);
  });
});
