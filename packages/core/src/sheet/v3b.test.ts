// V3b – razítko (připomínky uživatele 2026-12-13): nové prázdné razítko rovnou na výkres, přesná poloha textu
// (draft.setPosition), vodítka zarovnání a náhled razítka na listu A4 / A3. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { alignPoint, blockOnSheet } from './paper-align.ts';

const T = 'připomínka uživatele 2026-12-13 / V3b';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const storeyId = h.editor.model.views[h.viewId]?.storeyId as string;
  const [sheetId] = run('sheet.place', { source: { kind: 'storey', id: storeyId } }) as [string];
  return { ...h, run, sheetId };
}

describe('V3b – razítko', () => {
  it(`${T}: Nové razítko 150 × 25 mm rovnou na výkres, jeden krok Zpět`, () => {
    const s = setup();
    const [blockId] = s.run('titleBlock.create', { width: 150, height: 25, sheetId: s.sheetId }) as [string];
    expect(s.editor.model.titleBlocks[blockId]).toMatchObject({ width: 150, height: 25 });
    expect(s.editor.model.sheets[s.sheetId]?.titleBlockId).toBe(blockId);
    s.editor.undo();
    expect(s.editor.model.titleBlocks[blockId]).toBeUndefined();
    expect(s.editor.model.sheets[s.sheetId]?.titleBlockId).not.toBe(blockId);
  });

  it(`${T}: přesná poloha textu X, Y opakovaně na stejné místo; čára se posune celá; zamčená ne`, () => {
    const s = setup();
    const [blockId] = s.run('titleBlock.create', { width: 150, height: 25 }) as [string];
    const own = { titleBlockId: blockId };
    const [a] = s.run('draft.create', {
      ...own,
      shape: { kind: 'text', at: { x: 3.2, y: 7.9 }, text: 'Zakázka', height: 2.5, align: 'left' },
    }) as [string];
    const [b] = s.run('draft.create', {
      ...own,
      shape: { kind: 'text', at: { x: 61, y: 4 }, text: '{jobNumber}', height: 2.5, align: 'right' },
    }) as [string];
    s.run('draft.setPosition', { draftId: a, x: 5, y: 12 });
    s.run('draft.setPosition', { draftId: b, x: 5, y: 12 });
    const at = (id: string) => {
      const sh = s.editor.model.drafts[id]?.shape;
      return sh?.kind === 'text' ? sh.at : null;
    };
    expect(at(a)).toEqual({ x: 5, y: 12 });
    expect(at(b)).toEqual(at(a));
    const [line] = s.run('draft.create', {
      ...own,
      shape: { kind: 'line', a: { x: 10, y: 0 }, b: { x: 10, y: 25 } },
    }) as [string];
    s.run('draft.setPosition', { draftId: line, x: 40 });
    expect(s.editor.model.drafts[line]?.shape).toMatchObject({ a: { x: 40, y: 0 }, b: { x: 40, y: 25 } });
    s.run('draft.update', { draftIds: [line], locked: true });
    expect(s.editor.execute('draft.setPosition', { draftId: line, x: 50 }).ok).toBe(false);
  });

  it(`${T}: vodítka – bod se srovná zvlášť v x a v y s nejbližším bodem do tolerance`, () => {
    const r = alignPoint(
      { x: 30.4, y: 9.2 },
      [
        { x: 30, y: 2 },
        { x: 70, y: 9 },
        { x: 100, y: 50 },
      ],
      1,
    );
    expect(r.point).toEqual({ x: 30, y: 9 });
    expect(r.guides).toHaveLength(2);
    expect(alignPoint({ x: 50, y: 30 }, [{ x: 30, y: 2 }], 1).guides).toHaveLength(0);
  });

  it(`${T}: náhled razítka 180 × 20 na A4 na výšku – papír a rámeček v souřadnicích razítka`, () => {
    const r = blockOnSheet({ key: 'A4', landscape: false }, { w: 180, h: 20 });
    expect(r.paper).toEqual({ x: -20, y: -10, w: 210, h: 297 });
    expect(r.frame).toEqual({ x: 0, y: 0, w: 180, h: 277 });
    const a3 = blockOnSheet({ key: 'A3', landscape: true }, { w: 180, h: 20 });
    expect(a3.frame.x + a3.frame.w).toBe(180);
    expect(a3.paper.w).toBe(420);
  });
});
