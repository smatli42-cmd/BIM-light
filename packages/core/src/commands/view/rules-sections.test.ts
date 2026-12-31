// Pravidla grafiky v řezu, jejich smazání a hlášení zrušených místních úprav (nálezy z praxe 2026-12-30).
import { describe, expect, it } from 'vitest';
import type { Id } from '../../ids/index.ts';
import { drawSection } from '../../section/draw.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { vec } from '../../geometry/index.ts';

const P = 'základ 30 / nález z praxe 2026-12-30';
const RED = '#c62828';

function setup() {
  const f = fixture();
  f.line(vec(0, 0), vec(4000, 0));
  const [sectionId = ''] = f.run('section.create', { start: vec(2000, -1000), end: vec(2000, 1000) });
  const [ruleId = ''] = f.run('rule.create', {
    name: 'Stěny červeně',
    conditions: [{ property: 'category', op: 'eq', value: 'wall' }],
    effect: { lineColor: RED },
  });
  return { f, sectionId, ruleId };
}

const isRed = (f: Fixture, id: Id) => JSON.stringify(drawSection(f.model, id)).includes(RED);
const notes = (f: Fixture, name: string, p: object) => {
  const r = f.editor.execute(name, p);
  if (!r.ok) throw new Error(r.error.message);
  return (r.notes ?? []).join(' ');
};
const view = (f: Fixture) => Object.values(f.model.views)[0]!;
const styles = (f: Fixture) => Object.values(f.model.display.styles);

describe(`${P}: pravidla grafiky v řezu`, () => {
  it(`${P}: view.setRules nastaví pravidlo jen v řezu a prázdný seznam ho vypne`, () => {
    const { f, sectionId, ruleId } = setup();
    expect(isRed(f, sectionId)).toBe(false);
    f.run('view.setRules', { viewId: sectionId, ruleIds: [ruleId] });
    expect(isRed(f, sectionId)).toBe(true);
    expect(view(f).local.ruleIds).toBeUndefined();
    f.run('view.setRules', { viewId: sectionId, ruleIds: [] });
    expect(isRed(f, sectionId)).toBe(false);
    expect(f.model.sections[sectionId]!.local).not.toHaveProperty('ruleIds');
  });

  it(`${P}: view.setRules vezme i 3D pohled`, () => {
    const { f, ruleId } = setup();
    const [v3 = ''] = f.run('view3d.create', {});
    f.run('view.setRules', { viewId: v3, ruleIds: [ruleId] });
    expect(f.model.views3d[v3]!.local.ruleIds).toEqual([ruleId]);
  });

  it(`${P}: rule.delete smaže pravidlo i z pohledů a řezů, Zpět ho vrátí`, () => {
    const { f, sectionId, ruleId } = setup();
    for (const viewId of [sectionId, view(f).id]) f.run('view.setRules', { viewId, ruleIds: [ruleId] });
    f.run('rule.delete', { ruleId });
    expect(f.model.display.rules[ruleId]).toBeUndefined();
    expect(JSON.stringify([f.model.views, f.model.sections])).not.toContain(ruleId);
    f.editor.undo();
    expect(f.model.sections[sectionId]!.local.ruleIds).toEqual([ruleId]);
    expect(f.editor.execute('rule.delete', { ruleId: 'nic' }).ok).toBe(false);
  });

  it(`${P}: pravidlo filtru rekonstrukce smazat nejde, pravidlo z kombinace přepisů zmizí i z ní`, () => {
    const { f, ruleId } = setup();
    const phase = Object.values(f.model.display.overrideCombinations).find((c) => c.phase && c.ruleIds[0])!;
    const r = f.editor.execute('rule.delete', { ruleId: phase.ruleIds[0] });
    expect(!r.ok && r.error.message).toMatch(/filtr rekonstrukce/);
    f.run('view.setRules', { viewId: view(f).id, ruleIds: [ruleId] });
    f.run('style.applyViewOverrides', { viewId: view(f).id });
    f.run('rule.delete', { ruleId });
    expect(JSON.stringify(f.model.display.overrideCombinations)).not.toContain(ruleId);
  });
});

describe(`${P}: přepnutí stylu řekne, které místní úpravy odložilo`, () => {
  it(`${P}: řez – vyjmenuje úpravy; bez úprav a při stejném stylu mlčí`, () => {
    const { f, sectionId } = setup();
    const other = styles(f).find((s) => s.id !== f.model.sections[sectionId]!.styleId)!.id;
    const back = f.model.sections[sectionId]!.styleId;
    expect(notes(f, 'section.update', { sectionId, styleId: other })).toBe('');
    f.run('section.update', { sectionId, styleId: back });
    f.run('display.setItems', { viewId: sectionId, items: { 'wall.above': { visible: false } } });
    expect(notes(f, 'section.update', { sectionId, styleId: back, scale: 50 })).toBe('');
    expect(notes(f, 'section.update', { sectionId, styleId: other })).toMatch(
      /místní úpravy .* zůstaly u stylu/,
    );
    expect(notes(f, 'section.update', { sectionId, styleId: back })).toMatch(/se vrátily jeho místní úpravy/);
  });

  it(`${P}: půdorys – totéž`, () => {
    const { f } = setup();
    const viewId = view(f).id;
    const other = styles(f).find((s) => s.id !== view(f).styleId)!.id;
    f.run('display.setItems', { viewId, items: { 'wall.above': { visible: false } } });
    expect(notes(f, 'view.setStyle', { viewId, styleId: other })).toMatch(/místní úpravy .* zůstaly u stylu/);
  });
});
