// Uložit jako nový styl z řezu a pohledu na fasádu (zadání uživatele 2026-12-31): nový styl dá stejnou kresbu,
// původní styl ani ostatní pohledy se nezmění, měřítko a skrytí zůstanou u výkresu.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Section } from '../../section/types.ts';
import { drawSection } from '../../section/draw.ts';
import { serializeProject } from '../../persistence/index.ts';
import { fixture, room, type Fixture } from '../../testing/fixture.ts';
import { viewDiff } from '../../view/diff.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const Z = 'zadání 2026-12-31 / styl z řezu';
const KINDS = [
  ['řez', 'section'],
  ['pohled na fasádu', 'elevation'],
] as const;

/** Dva stejné řezy (pohledy) místnosti; první má úpravy všeho, co se do stylu ukládá. */
function setup(kind: Section['kind']) {
  const f = fixture();
  room(f);
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.keys(f.model.slabTypes)[0],
    rect: { a: vec(0, 0), b: vec(4000, 3000) },
  });
  const y = kind === 'section' ? 1500 : -2000;
  const line = { start: vec(-2000, y), end: vec(6000, y), kind, styleId: f.style('Projekt') };
  const [a = ''] = f.run('section.create', { ...line, scale: 50 });
  const [b = ''] = f.run('section.create', { ...line, scale: 100 });
  const [ruleId = ''] = f.run('rule.create', {
    name: 'Stěny červeně',
    conditions: [{ property: 'category', op: 'eq', value: 'wall' }],
    effect: { lineColor: '#c62828' },
  });
  f.run('view.setRules', { viewId: a, ruleIds: [ruleId] });
  f.run('section.setLayerStates', { sectionId: a, states: { [f.layer('Desky')]: { mode: 'halftone' } } });
  f.run('display.setItems', { viewId: a, items: { 'section.levelLine': { visible: false } } });
  const phase = Object.values(f.model.display.overrideCombinations).find(
    (c) => c.name === 'Fáze – plánovaný stav',
  )!.id;
  f.run('section.update', { sectionId: a, phaseFilterId: phase });
  return { f, a, b, ruleId, phase };
}

const draw = (f: { readonly model: Fixture['model'] }, id: Id) => JSON.stringify(drawSection(f.model, id));

describe(Z, () => {
  for (const [name, kind] of KINDS) {
    it(`${Z} 1–3: ${name} – styl vznikne, úpravy zmizí, kresba je stejná i na jiném výkresu; Zpět vše vrátí`, () => {
      const { f, a, b, phase } = setup(kind);
      const before = f.model;
      const [picture, other] = [draw(f, a), draw(f, b)];
      expect(picture).not.toBe(other);
      expect(drawSection(f.model, a).primitives.length).toBeGreaterThan(5);
      expect(picture).toContain('#c62828');
      expect(viewDiff(before.display, before.sections[a]!).map((e) => e.part)).toEqual(
        expect.arrayContaining(['layer', 'item', 'rule', 'phase']),
      );
      const [styleId = ''] = f.run('style.saveFromView', { viewId: a, name: 'Můj řez' });
      const s = f.model.sections[a]!;
      expect(s.styleId).toBe(styleId);
      expect(viewDiff(f.model.display, s)).toEqual([]);
      expect(f.model.display.styles[styleId]).toMatchObject({ name: 'Můj řez', phaseFilterId: phase });
      expect(draw(f, a)).toBe(picture);
      // Původní styl a ostatní pohledy beze změny.
      for (const [id, st] of Object.entries(before.display.styles))
        expect(f.model.display.styles[id]).toEqual(st);
      expect(f.model.views).toEqual(before.views);
      expect(f.model.sections[b]).toEqual(before.sections[b]);
      expect(draw(f, b)).toBe(other);
      // Druhý výkres se stylem a stejným měřítkem má stejnou kresbu.
      f.run('section.update', { sectionId: b, styleId, scale: 50 });
      expect(draw(f, b).replaceAll(b, a)).toBe(picture);
      f.editor.undo();
      f.editor.undo();
      expect(f.model).toEqual(before);
    });
  }

  it(`${Z} 1: podrobnost a grafika kategorie se přidají ke stylu, zbytek grafiky stylu zůstane`, () => {
    const { f, a } = setup('section');
    const s = f.model.sections[a]!;
    const { styles } = f.model.display;
    const style = { ...styles[s.styleId]!, categoryGraphics: { wall: { cutPen: 6, lineColor: '#00aa00' } } };
    const local = { ...s.local, detail: 'fine', categoryGraphics: { wall: { cutPen: 2 } } } as const;
    const model = {
      ...f.model,
      display: { ...f.model.display, styles: { ...styles, [style.id]: style } },
      sections: { ...f.model.sections, [a]: { ...s, local } },
    };
    let n = 0;
    const ed = new Editor(model, { registry: createCoreRegistry(), newId: () => `novy-${++n}` });
    const picture = draw(ed, a);
    const r = ed.execute('style.saveFromView', { viewId: a, name: 'Jemný' });
    expect(r.ok).toBe(true);
    const made = ed.model.display.styles[ed.model.sections[a]!.styleId]!;
    expect(made).toMatchObject({
      name: 'Jemný',
      detail: 'fine',
      categoryGraphics: { wall: { cutPen: 2, lineColor: '#00aa00' } },
    });
    expect(draw(ed, a)).toBe(picture);
  });

  it(`${Z} 5: měřítko, skryté prvky a skryté čáry zůstanou u výkresu, do stylu nejdou`, () => {
    const { f, a } = setup('section');
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!.id;
    f.run('view.hideLine', { viewId: a, at: { x: 6300, y: 1500 } });
    f.run('view.hideElements', { viewId: a, elementIds: [wall] });
    const before = f.model.sections[a]!;
    const [styleId = ''] = f.run('style.saveFromView', { viewId: a, name: 'Můj řez' });
    const { styleId: _s, local: _l, phaseFilterId: _p, layerCombinationId: _c, ...rest } = before;
    expect(before.hiddenElements).toEqual([wall]);
    expect(before.hiddenLines).toHaveLength(1);
    expect(f.model.sections[a]).toMatchObject(rest);
    expect(JSON.stringify(f.model.display.styles[styleId])).not.toContain(wall);
  });

  it(`${Z} 6: styl z řezu jde převzít do jiného projektu i s kombinací vrstev a pravidlem`, () => {
    const { f, a } = setup('section');
    f.run('style.saveFromView', { viewId: a, name: 'Můj řez' });
    const target = fixture();
    const source = JSON.parse(serializeProject(f.model)) as unknown;
    target.run('project.applyStandards', { source, parts: { styles: ['Můj řez'] } });
    const d = target.model.display;
    const style = d.styles[target.style('Můj řez')]!;
    expect(d.layerCombinations[style.layerCombinationId]!.states[target.layer('Desky')]!.halftone).toBe(true);
    const rules = d.overrideCombinations[style.overrideCombinationId]!.ruleIds.map((id) => d.rules[id]!.name);
    expect(rules[0]).toBe('Stěny červeně');
    expect(style.items?.['section.levelLine']).toMatchObject({ visible: false });
  });
});
