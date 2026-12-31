// Zpět / Znovu a rozdělaný nástroj (revize 50-2) a krok zpět v řetězu stěn (revize 50-3).
import { allWalls, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Controller } from '../interaction/controller.ts';
import { at } from '../testing/house-session.ts';
import { canRedo } from './history.ts';
import { Session } from './session.ts';

function wall(s: Session, y: number): Id {
  const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
  const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] as Id;
}
const count = (s: Session) => allWalls(s.model).length;

describe('revize kódu 50-2, 50-3: Zpět / Znovu a rozdělaný nástroj', () => {
  /** Řetěz stěn myší: tři kliky = dvě stěny, řetěz pokračuje. */
  function chain() {
    const s = new Session();
    const c = new Controller(s);
    s.setTool('wall');
    for (const [x, y] of [
      [100, 400],
      [400, 400],
      [400, 100],
    ] as const) {
      c.move(at(x, y));
      c.down(at(x, y));
      c.up(at(x, y));
    }
    return { s, c };
  }
  const key = (k: string, ctrl = false) => ({ key: k, ctrl, shift: false, alt: false });
  const click = (c: Controller, x: number, y: number) => {
    c.move(at(x, y));
    c.down(at(x, y));
    c.up(at(x, y));
  };

  it('revize 50-2: Ctrl+Z uprostřed řetězu stěn udělá krok zpět v řetězu a řetěz pokračuje', () => {
    const { s, c } = chain();
    expect(count(s)).toBe(2);
    const tool = s.tool;
    expect(c.key(key('z', true))).toBe(true);
    expect(count(s)).toBe(1);
    expect(s.tool).toBe(tool);
    // Další klik naváže na první stěnu (dřív: napojení na smazanou stěnu, příkaz odmítnut).
    click(c, 400, 200);
    expect(count(s)).toBe(2);
    expect(s.toasts.filter((t) => t.kind === 'bad')).toEqual([]);
    const rels = Object.values(s.model.relations).filter((r) => r.kind === 'wall-connection');
    expect(rels).toHaveLength(1);
  });

  it('revize 50-2: Ctrl+Z na začátku řetězu ubere první bod, projekt vrátí až další (návrhy 12-30 B4)', () => {
    const s = new Session();
    const c = new Controller(s);
    wall(s, 5000);
    s.setTool('wall');
    click(c, 100, 400);
    c.move(at(400, 400));
    expect(s.tool.tracker()).not.toBeNull();
    const tool = s.tool;
    c.key(key('z', true));
    expect(count(s)).toBe(1);
    expect(s.tool).toBe(tool);
    expect(s.tool.tracker()).toBeNull();
    c.key(key('z', true));
    expect(count(s)).toBe(0);
    expect(s.tool.id).toBe('wall');
  });

  it('revize 50-2: Zpět při rozdělaném obrysu desky ubere bod a pak vrátí krok projektu (návrhy 12-30 B4)', () => {
    const s = new Session();
    const c = new Controller(s);
    wall(s, 5000);
    s.setTool('slab');
    click(c, 100, 400);
    click(c, 400, 400);
    const tool = s.tool;
    expect(tool.escape()).toBe(true);
    click(c, 100, 400);
    expect(s.undo()).toBe(true);
    expect(s.tool).toBe(tool);
    expect(count(s)).toBe(1);
    expect(s.tool.escape()).toBe(false);
    expect(s.undo()).toBe(true);
    expect(count(s)).toBe(0);
    expect(s.tool.id).toBe('slab');
  });

  it('revize 50-2: Zpět v nástroji Výběr nechá výběr prvků, které zůstaly', () => {
    const s = new Session();
    const a = wall(s, 0);
    wall(s, 2000);
    s.selection.only('wallIds', [a]);
    expect(s.undo()).toBe(true);
    expect(s.tool.id).toBe('select');
    expect(s.selection.walls).toEqual([a]);
  });

  it('revize 50-2: Zpět vezme příkazu Přesun jeho výběr – nástroj se vrátí na Výběr bez chybové hlášky', () => {
    const s = new Session();
    const a = wall(s, 0);
    s.selection.only('wallIds', [a]);
    s.setTool('move');
    expect(s.tool.id).toBe('move');
    expect(s.undo()).toBe(true);
    expect(s.tool.id).toBe('select');
    expect(s.toasts).toEqual([]);
  });

  it('revize 50-3: Backspace smaže stěnu řetězu, ne jiný příkaz, který proběhl mezi kliky', () => {
    const { s, c } = chain();
    const [first] = allWalls(s.model);
    s.run('wall.setProperties', { wallIds: [first!.id], status: 'existing' });
    expect(c.key(key('Backspace'))).toBe(true);
    expect(count(s)).toBe(1);
    expect(allWalls(s.model)[0]?.status).toBe('existing');
    // Znovu nevrátí stěnu bez vědomí nástroje.
    expect(s.redo()).toBe(false);
    expect(count(s)).toBe(1);
  });

  it('revize 50-3: krok zpět v řetězu nenechá v historii nic, co by Ctrl+Y vrátilo', () => {
    const { s, c } = chain();
    const steps = s.editor.history.length;
    c.key(key('Backspace'));
    expect(count(s)).toBe(1);
    expect(s.editor.history).toHaveLength(steps - 1);
    expect(canRedo(s)).toBe(false);
    expect(s.redo()).toBe(false);
    expect(count(s)).toBe(1);
  });
  it('revize 51-3: stěnu řetězu smaže jiný příkaz (AI, info box) – další klik řetěz naváže dál', () => {
    const { s, c } = chain();
    const last = allWalls(s.model).at(-1)!;
    expect(s.run('wall.delete', { wallIds: [last.id] }).ok).toBe(true);
    click(c, 100, 100);
    // Nová stěna vznikla bez odkazu na smazanou; žádná chybová hláška, řetěz nezůstal viset.
    expect(count(s)).toBe(2);
    expect(s.toasts.filter((t) => t.kind === 'bad')).toEqual([]);
    click(c, 300, 100);
    expect(count(s)).toBe(3);
  });

  it('revize 51-3: první stěnu řetězu smaže jiný příkaz – uzavření obrysu se na ni nenapojí', () => {
    const { s, c } = chain();
    const first = allWalls(s.model)[0]!;
    expect(s.run('wall.delete', { wallIds: [first.id] }).ok).toBe(true);
    click(c, 100, 100);
    click(c, 100, 400);
    expect(s.toasts.filter((t) => t.kind === 'bad')).toEqual([]);
    expect(count(s)).toBe(3);
  });
});
