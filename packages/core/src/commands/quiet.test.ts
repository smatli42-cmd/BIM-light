// Prohlížení bez kroku Zpět (fronta 04-4).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

describe('fronta 04-4: příkaz bez kroku Zpět', () => {
  it('fronta 04-4: Zpět vrátí poslední úpravu, ne přepnutou sadu; Znovu sadu také nechá', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(5000, 0));
    const steps = f.editor.history.length;
    const styleId = f.style('Elektro');
    const styleNow = () => f.model.views[f.viewId]?.styleId;
    expect(styleNow()).not.toBe(styleId);
    expect(f.editor.executeQuiet('view.setStyle', { viewId: f.viewId, styleId }).ok).toBe(true);
    expect(f.editor.history).toHaveLength(steps);
    f.editor.undo();
    expect(f.model.elements[wall]).toBeUndefined();
    expect(styleNow()).toBe(styleId);
    f.editor.redo();
    expect(f.model.elements[wall]).toBeDefined();
    expect(styleNow()).toBe(styleId);
  });

  it('fronta 04-4: pohled vytvořený bez kroku má po Zpět stejné id; chybný příkaz nic nezmění', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(5000, 0));
    const params = { storeyId: f.storeyId, styleId: f.style('Elektro'), scale: 100, saved: false };
    const r = f.editor.executeQuiet('view.create', params);
    const id = r.ok ? r.created[0] : '';
    f.editor.undo();
    expect(f.model.views[id as string]).toBeDefined();
    const before = f.model;
    expect(f.editor.executeQuiet('view.setStyle', { viewId: 'x', styleId: 'y' }).ok).toBe(false);
    expect(f.model).toBe(before);
  });

  it('fronta 04-4: dřívější krok, který měnil jen tutéž sadu, zmizí – Zpět neudělá prázdný krok', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(5000, 0));
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Elektro') });
    f.editor.executeQuiet('view.setStyle', { viewId: f.viewId, styleId: f.style('Studie') });
    f.editor.undo();
    expect(f.model.elements[wall]).toBeUndefined();
  });

  it('fronta 04-4: krok, na který příkaz nejde použít (řez tam ještě není), zůstane', () => {
    const f = fixture();
    const [id] = f.run('section.create', { start: vec(-1000, 0), end: vec(6000, 0) });
    const styleId = f.style('Elektro');
    f.editor.executeQuiet('section.update', { sectionId: id, styleId });
    f.editor.undo();
    expect(f.model.sections[id as string]).toBeUndefined();
    f.editor.redo();
    expect(f.model.sections[id as string]?.styleId).toBe(styleId);
  });
});
