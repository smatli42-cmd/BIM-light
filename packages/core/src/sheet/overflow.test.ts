// Zkušební stavby 9-6 (docs/revize/2026-12-30-vykresy.md): kresba přerostla výkres a program mlčel.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { overflowNotes } from './overflow.ts';

function setup() {
  const { editor } = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [storeyId] = Object.keys(editor.model.storeys);
  const [sheetId = ''] = run('organizer.placeViews', { sources: [{ kind: 'storey', id: storeyId }] });
  const drawing = () => editor.model.sheets[sheetId]!.drawings[0]!;
  return { editor, run, sheetId, drawing, notes: () => overflowNotes(editor.model, sheetId) };
}

describe('zkušební stavby 9-6: kresba mimo výkres', () => {
  it('po umístění mlčí, po zvětšení měřítka řekne, která kresba vyjela z rámečku; Zpět to vrátí', () => {
    const h = setup();
    expect(h.notes()).toEqual([]);
    h.run('view.setScale', { viewId: h.drawing().source.id, scale: 10 });
    expect(h.notes()).toHaveLength(1);
    expect(h.notes()[0]).toMatch(/^Mimo rámeček výkresu zasahuje „.+“\.$/);
    const q = h.editor.query('sheet.drawings', { sheetId: h.sheetId });
    expect(q.ok && (q.data as { overflow: unknown[] }).overflow).toEqual([
      { drawingId: h.drawing().id, name: expect.any(String), over: 'frame' },
    ]);
    h.editor.undo();
    expect(h.notes()).toEqual([]);
  });

  it('kresba pod razítkem se ohlásí taky', () => {
    const h = setup();
    h.run('sheet.update', { sheetId: h.sheetId, format: { key: 'A0', landscape: true } });
    expect(h.notes()).toEqual([]);
    h.run('sheet.moveDrawing', { sheetId: h.sheetId, drawingId: h.drawing().id, at: { x: 1060, y: 150 } });
    expect(h.notes()[0]).toMatch(/^Pod razítko zasahuje „.+“\.$/);
  });
});
