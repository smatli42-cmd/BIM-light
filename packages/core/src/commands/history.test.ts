import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { fixture } from '../testing/fixture.ts';
import { createCoreRegistry } from './all.ts';
import { Editor } from './editor.ts';

/** Editor s malým limitem historie a zkratkou „nakresli stěnu ve výšce y“. */
function small(historyLimit: number) {
  const newId = sequentialIds();
  const editor = new Editor(createEmptyProject(newId, 'Test'), {
    registry: createCoreRegistry(),
    newId,
    historyLimit,
  });
  const storeyId = Object.keys(editor.model.storeys)[0];
  const typeId = Object.keys(editor.model.wallTypes)[0];
  const wall = (y: number) => {
    const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
    const r = editor.execute('wall.create', { storeyId, typeId, path });
    if (!r.ok) throw new Error(r.error.message);
  };
  const count = () => Object.keys(editor.model.elements).length;
  return { editor, wall, count };
}

describe('revize kódu 01-1, 01-2: značka v historii místo indexu', () => {
  it('revize 01-1: Zpět uvnitř úprav → Zrušit → Znovu nejde', () => {
    const f = fixture();
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const entry = f.model;
    const mark = f.editor.mark();
    f.line({ x: 0, y: 1000 }, { x: 4000, y: 1000 });
    f.line({ x: 0, y: 2000 }, { x: 4000, y: 2000 });
    f.editor.undo();
    f.editor.rollback(mark);
    expect(f.model).toBe(entry);
    expect(f.editor.canRedo).toBe(false);
    expect(f.editor.redo()).toBe(false);
    expect(f.editor.history).toEqual(['Stěna']);
  });

  it('revize 01-2: po přetečení limitu historie Zrušit vrátí i první krok úprav', () => {
    const { editor, wall, count } = small(3);
    wall(0);
    wall(1000);
    wall(2000);
    const entry = editor.model;
    const mark = editor.mark();
    wall(3000);
    wall(4000);
    editor.rollback(mark);
    expect(editor.model).toBe(entry);
    expect(count()).toBe(3);
    expect(editor.history).toEqual(['Stěna']);
  });

  it('revize 01-2: po přetečení limitu historie Hotovo sloučí všechny kroky úprav do jednoho', () => {
    const { editor, wall, count } = small(3);
    wall(0);
    wall(1000);
    wall(2000);
    const entry = editor.model;
    const mark = editor.mark();
    wall(3000);
    wall(4000);
    expect(editor.squash(mark, 'Upravit skupinu')).toBe(true);
    expect(editor.history).toEqual(['Stěna', 'Upravit skupinu']);
    expect(count()).toBe(5);
    editor.undo();
    expect(editor.model).toBe(entry);
  });

  it('revize 01-2: úpravy delší než limit historie – Zrušit i Hotovo se vracejí k modelu značky', () => {
    const a = small(3);
    a.wall(0);
    const entry = a.editor.model;
    const mark = a.editor.mark();
    for (const y of [1000, 2000, 3000, 4000, 5000]) a.wall(y);
    expect(a.editor.squash(mark, 'Upravit skupinu')).toBe(true);
    expect(a.editor.history).toEqual(['Upravit skupinu']);
    a.editor.undo();
    expect(a.editor.model).toBe(entry);

    const b = small(3);
    b.wall(0);
    const start = b.editor.model;
    const m = b.editor.mark();
    for (const y of [1000, 2000, 3000, 4000, 5000]) b.wall(y);
    b.editor.rollback(m);
    expect(b.editor.model).toBe(start);
    expect(b.editor.canUndo).toBe(false);
  });

  it('revize 04-1: Zpět s hranicí se zastaví na značce, Znovu nevrátí krok z doby před značkou', () => {
    const f = fixture();
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    f.line({ x: 0, y: 1000 }, { x: 4000, y: 1000 });
    f.editor.undo();
    const entry = f.model;
    const mark = f.editor.mark();
    expect(f.editor.canUndoFrom(mark)).toBe(false);
    expect(f.editor.canRedoFrom(mark)).toBe(false);
    expect(f.editor.undo(mark)).toBe(false);
    expect(f.editor.redo(mark)).toBe(false);
    expect(f.model).toBe(entry);
    f.line({ x: 0, y: 2000 }, { x: 4000, y: 2000 });
    const inside = f.model;
    expect(f.editor.canUndoFrom(mark)).toBe(true);
    expect(f.editor.undo(mark)).toBe(true);
    expect(f.editor.undo(mark)).toBe(false);
    expect(f.model).toBe(entry);
    expect(f.editor.redo(mark)).toBe(true);
    expect(f.model).toBe(inside);
    // Bez hranice jde Zpět dál jako dřív.
    expect(f.editor.undo()).toBe(true);
    expect(f.editor.undo()).toBe(true);
  });

  it('revize 01-2: Hotovo bez kroků nic nesloučí a značka z doby před načtením jiného stavu nevadí', () => {
    const f = fixture();
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const mark = f.editor.mark();
    expect(f.editor.squash(mark, 'Upravit skupinu')).toBe(false);
    expect(f.editor.history).toEqual(['Stěna']);
    const saved = f.editor.saveState();
    f.editor.load(createEmptyProject(() => 'x', 'Cvičný projekt'));
    f.editor.restoreState(saved);
    expect(f.editor.canUndoFrom(mark)).toBe(false);
    expect(f.editor.history).toEqual(['Stěna']);
  });
});
