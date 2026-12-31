// Režim Upravit skupinu: co se v něm nakreslí, patří skupině – pro všechny druhy, které členem být mohou
// (revize 04-3; druhy bere jádro z registru, sloupec `groupMember`).
import { leafMembers, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { editedIds, finishEdit, selectedIds, startEdit } from './groups.ts';
import { Session } from './session.ts';

const pt = (x: number, y: number) => ({ x, y });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

function grouped() {
  const s = new Session();
  const wall = (y: number) =>
    make(s, 'wall.create', {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      path: { kind: 'line', start: pt(0, y), end: pt(6000, y) },
    })[0] as Id;
  const a = wall(0);
  const b = wall(5000);
  const [groupId] = make(s, 'group.create', { memberIds: [a, b], name: 'Jádro' });
  return { s, a, b, groupId: groupId as Id };
}

const stairParams = (s: Session) => ({
  storeyId: s.storeyId,
  shape: 'straight',
  origin: pt(1000, 1500),
  width: 1000,
  railings: 'right',
});

describe('revize 04-3: nakreslené v úpravách skupiny se stane členem pro všechny druhy z registru', () => {
  it('revize 04-3: schodiště nakreslené v úpravách je po Hotovo členem skupiny; zábradlí jde s ním', () => {
    const { s, a, b, groupId } = grouped();
    startEdit(s, groupId);
    const [stair, railing] = make(s, 'stair.createPreset', stairParams(s)) as [Id, Id];
    // Už během úprav patří schodiště k upravované skupině (nekreslí se ztlumeně).
    expect(editedIds(s)?.has(stair)).toBe(true);
    finishEdit(s, true);
    expect(s.model.groups[groupId]?.memberIds).toEqual([a, b, stair]);
    expect(s.model.groups[groupId]?.memberIds).not.toContain(railing);
    expect(leafMembers(s.model, groupId)).toContain(stair);
    // Po Hotovo je vybraná celá skupina včetně schodiště; celé úpravy jsou jeden krok Zpět.
    expect(s.selection.stairs).toEqual([stair]);
    expect(s.undo()).toBe(true);
    expect(s.model.stairs[stair]).toBeUndefined();
    expect(s.model.groups[groupId]?.memberIds).toEqual([a, b]);
  });

  it('revize 04-3: Zrušit úpravy schodiště zahodí; 2D kresba členem nebude, volné zábradlí ano (návrhy A20)', () => {
    const { s, a, b, groupId } = grouped();
    startEdit(s, groupId);
    const [stair] = make(s, 'stair.createPreset', stairParams(s)) as [Id];
    finishEdit(s, false);
    expect(s.model.stairs[stair]).toBeUndefined();
    startEdit(s, groupId);
    const free = { kind: 'free', points: [pt(1000, 3000), pt(4000, 3000)] };
    const [railing] = make(s, 'railing.create', { storeyId: s.storeyId, segments: [free] }) as [Id];
    const line = { kind: 'line', a: pt(500, 4000), b: pt(2500, 4000) };
    const [draft] = make(s, 'draft.create', { storeyId: s.storeyId, shape: line }) as [Id];
    finishEdit(s, true);
    expect(s.model.groups[groupId]?.memberIds).toEqual([a, b, railing]);
    expect(s.model.railings[railing]).toBeTruthy();
    expect(s.model.drafts[draft]).toBeTruthy();
  });

  it('revize 04-3: výběr pro skupiny vynechá řez a 2D kresbu (klíče z registru), zábradlí nechá', () => {
    const s = new Session();
    s.selection.setKinds({ wallIds: ['w'], railingIds: ['z'], sectionIds: ['r'], draftIds: ['c'] });
    expect(selectedIds(s).sort()).toEqual(['w', 'z']);
  });
});
