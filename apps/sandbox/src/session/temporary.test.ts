// Skrýt / Izolovat myší a klávesou pro všechny druhy prvků (revize 04-3): výběr se předá celý, druhy zná
// registr jádra; výsledek je stejný jako po příkazu view.hideTemporary / isolateTemporary / hideElements.
import { type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { hiddenIn, hiddenLabels, hideInView } from './hidden.ts';
import { Session } from './session.ts';
import { hideSelection, isolateSelection, selectedElements, temporaryKey, temporaryOf } from './temporary.ts';

const pt = (x: number, y: number) => ({ x, y });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

/** Sezení se stěnou s otvorem, schodištěm se zábradlím, čarou 2D kresby, kótou a řezem. */
function scene() {
  const s = new Session();
  const storeyId = s.storeyId;
  const path = { kind: 'line', start: pt(0, 0), end: pt(9000, 0) };
  const [wall] = make(s, 'wall.create', { storeyId, typeId: s.wallTypeId, path });
  const [opening] = make(s, 'opening.create', {
    wallId: wall,
    offset: 1000,
    width: 900,
    height: 2100,
    sill: 0,
  });
  const [stair, railing] = make(s, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: pt(1200, 1500),
    width: 1000,
    railings: 'right',
  });
  const [draft] = make(s, 'draft.create', {
    storeyId,
    shape: { kind: 'line', a: pt(500, 5000), b: pt(2500, 5000) },
  });
  const [dim] = make(s, 'dimension.create', {
    kind: 'length',
    ref: { wallId: wall, face: 'ref' },
    viewId: s.viewId,
  });
  const [section] = make(s, 'section.create', { start: pt(-1000, 2000), end: pt(10000, 2000) });
  const [level] = make(s, 'levelDim.create', {
    sectionId: section,
    ref: { kind: 'storey', storeyId },
    at: 2000,
  });
  const ids = { wall, opening, stair, railing, draft, dim, section, level };
  return { s, ...(ids as Record<keyof typeof ids, Id>) };
}

describe('revize 04-3: Skrýt / Izolovat myší pro všechny druhy z registru', () => {
  it('revize 04-3: Alt+H skryje vybrané schodiště, zábradlí a 2D kresbu – stejně jako příkaz', () => {
    const c = scene();
    const { s } = c;
    s.selection.setKinds({ stairIds: [c.stair], railingIds: [c.railing], draftIds: [c.draft] });
    expect(selectedElements(s).sort()).toEqual([c.stair, c.railing, c.draft].sort());
    expect(temporaryKey(s, 'h', true, false)).toBe(true);
    const byMouse = temporaryOf(s, s.viewId);
    expect(byMouse?.mode).toBe('hide');
    expect([...(byMouse?.elementIds ?? [])].sort()).toEqual([c.stair, c.railing, c.draft].sort());
    expect(s.selection.empty).toBe(true);
    // Co jde myší, jde jedním příkazem se stejným výsledkem (základ 6, 15).
    s.undo();
    make(s, 'view.hideTemporary', { viewId: s.viewId, elementIds: [...(byMouse?.elementIds ?? [])] });
    expect(temporaryOf(s, s.viewId)).toEqual(byMouse);
  });

  it('revize 04-3: Alt+I izoluje vybrané schodiště; kóta a řez jdou skrýt také', () => {
    const c = scene();
    const { s } = c;
    s.selection.only('stairIds', [c.stair]);
    expect(isolateSelection(s)).toBe(true);
    expect(temporaryOf(s, s.viewId)).toEqual({ mode: 'isolate', elementIds: [c.stair] });
    s.undo();
    s.selection.setKinds({ dimensionIds: [c.dim], sectionIds: [c.section] });
    expect(hideSelection(s)).toBe(true);
    expect(temporaryOf(s, s.viewId)?.elementIds).toEqual([c.dim, c.section]);
  });

  it('revize 04-3: Skrýt v pohledu bere všechny druhy a seznam Odkrýt je pojmenuje z registru', () => {
    const c = scene();
    const { s } = c;
    s.selection.setKinds({
      wallIds: [c.wall],
      stairIds: [c.stair],
      railingIds: [c.railing],
      draftIds: [c.draft],
    });
    expect(hideInView(s)).toBe(true);
    const byMouse = [...hiddenIn(s, s.viewId)];
    expect(byMouse.sort()).toEqual([c.wall, c.stair, c.railing, c.draft].sort());
    const labels = Object.fromEntries(hiddenLabels(s, s.viewId).map((h) => [h.id, h.label]));
    expect(labels).toEqual({
      [c.wall]: 'Stěna 1',
      [c.stair]: 'Schodiště 1',
      [c.railing]: 'Zábradlí 1',
      [c.draft]: '2D kresba 1',
    });
    s.undo();
    make(s, 'view.hideElements', { viewId: s.viewId, elementIds: byMouse });
    expect([...hiddenIn(s, s.viewId)].sort()).toEqual(byMouse);
    // Otvor a smazaný prvek mají v seznamu také jméno.
    make(s, 'view.hideElements', { viewId: s.viewId, elementIds: [c.opening] });
    make(s, 'selection.delete', { stairIds: [c.stair] });
    const after = Object.fromEntries(hiddenLabels(s, s.viewId).map((h) => [h.id, h.label]));
    expect(after[c.opening]).toBe('Otvor 1');
    // Se schodištěm se smazalo i jeho zábradlí.
    expect(after[c.stair]).toMatch(/^Smazaný prvek [12]$/);
  });

  it('revize 04-3: anotace okna řezu skrýt nejde – jádro vrátí hlášku, výběr zůstane', () => {
    const c = scene();
    const { s } = c;
    s.selection.only('levelDimIds', [c.level]);
    expect(hideSelection(s, c.section)).toBe(false);
    expect(s.toasts.at(-1)?.text).toMatch(/anotace okna řezu – ta skrýt nejde/);
    expect(s.selection.of('levelDimIds')).toEqual([c.level]);
    expect(temporaryOf(s, c.section)).toBeNull();
  });
});
