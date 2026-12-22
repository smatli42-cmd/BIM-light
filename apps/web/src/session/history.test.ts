// Jedna metoda Zpět / Znovu v sezení (revize 60-2) a její hranice: úpravy skupiny (04-1) a dialogy (62-1).
// Rozdělaný nástroj a řetěz stěn jsou v history-tools.test.ts.
import { allWalls, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { finishEdit, startEdit } from './groups.ts';
import { canRedo, canUndo, openUndoScope } from './history.ts';
import { closePriorities, openPriorities } from './priorities-dialog.ts';
import { Session } from './session.ts';
import { openWindowEditor } from './window-state.ts';

function wall(s: Session, y: number): Id {
  const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
  const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] as Id;
}
const count = (s: Session) => allWalls(s.model).length;

/** Sezení se skupinou dvou stěn a třetí stěnou nakreslenou těsně před vstupem do úprav. */
function grouped() {
  const s = new Session();
  const a = wall(s, 0);
  const b = wall(s, 2000);
  const r = s.run('group.create', { memberIds: [a, b], name: 'Jádro' });
  if (!r.ok) throw new Error(r.error.message);
  wall(s, 6000);
  return { s, a, b, groupId: r.created[0] as Id };
}

describe('revize kódu 60-2: jedna metoda Zpět / Znovu v sezení', () => {
  it('revize 60-2: s.undo() a s.redo() vrátí a zopakují krok a oznámí změnu stavu', () => {
    const s = new Session();
    wall(s, 0);
    let states = 0;
    s.subscribe((kind) => kind === 'state' && states++);
    expect(s.undo()).toBe(true);
    expect(count(s)).toBe(0);
    expect(states).toBeGreaterThan(0);
    expect(canUndo(s)).toBe(false);
    expect(s.undo()).toBe(false);
    expect(s.redo()).toBe(true);
    expect(count(s)).toBe(1);
    expect(canRedo(s)).toBe(false);
  });

  it('revize 04-1: v režimu Upravit skupinu jde Zpět jen ke kroku vstupu', () => {
    const { s, a, groupId } = grouped();
    const entry = s.model;
    startEdit(s, groupId);
    expect(canUndo(s)).toBe(false);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(entry);
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(entry);
    expect(count(s)).toBe(3);
  });

  it('revize 04-1: Zrušit po Zpět uvnitř úprav vrátí model přesně do stavu při vstupu, bez Znovu', () => {
    const { s, a, groupId } = grouped();
    const entry = s.model;
    startEdit(s, groupId);
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.undo();
    finishEdit(s, false);
    expect(s.model).toBe(entry);
    expect(canRedo(s)).toBe(false);
    // Po skončení režimu jde Zpět zase dál: vrátí stěnu nakreslenou před vstupem.
    expect(s.undo()).toBe(true);
    expect(count(s)).toBe(2);
  });

  it('revize 04-1: Hotovo sloučí všechny kroky režimu do jednoho kroku Zpět', () => {
    const { s, a, groupId } = grouped();
    const entry = s.model;
    const steps = s.editor.history.length;
    startEdit(s, groupId);
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.run('wall.move', { wallIds: [a], vector: { x: 0, y: -500 } });
    s.undo();
    finishEdit(s, true);
    expect(s.editor.history).toHaveLength(steps + 1);
    expect(s.editor.history.at(-1)).toBe('Upravit skupinu');
    expect(canRedo(s)).toBe(false);
    s.undo();
    expect(s.model).toBe(entry);
  });

  it('revize 62-1: editor okna – Ctrl+Z hned po otevření nevrátí krok z výkresu', () => {
    const s = new Session();
    const r = s.run('windowType.create', { template: 'okno-1k' });
    const typeId = r.ok ? (r.created[0] as Id) : '';
    wall(s, 0);
    const drawn = s.model;
    openWindowEditor(s, typeId);
    // Hranici otevírá okno Editoru typů po vykreslení (WindowShell).
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null);
    expect(canUndo(s)).toBe(false);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(drawn);
    s.run('windowType.splitPanel', { typeId, path: [], dir: 'cols' });
    expect(s.model).not.toBe(drawn);
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(drawn);
    expect(s.redo()).toBe(true);
    s.typeEditor = null;
    // Po zavření editoru platí zase celá historie.
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(true);
    expect(count(s)).toBe(0);
  });

  it('revize 62-1: okno Priority spojování – Ctrl+Z hned po otevření nevrátí krok z výkresu', () => {
    const s = new Session();
    wall(s, 0);
    const drawn = s.model;
    openPriorities(s);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(drawn);
    s.run('material.setJoinPolicy', { policy: 'Nosné zdivo má přednost.' });
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(false);
    expect(s.model).toBe(drawn);
    closePriorities(s);
    expect(s.undo()).toBe(true);
    expect(count(s)).toBe(0);
  });
});
