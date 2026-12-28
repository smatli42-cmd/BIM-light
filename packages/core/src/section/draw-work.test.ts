// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { drawSection } from './draw.ts';
import { sectionStoreyLevels } from './storey-levels.ts';

describe('fronta 31-1: kresba řezu', () => {
  it('fronta 31-1: týž řez téhož modelu se sestaví jednou, i pro úrovně podlaží; změna a Zpět sedí', () => {
    const h = houseEditor();
    // Vlastní posun jen kvůli čerstvému modelu (dům sdílejí i jiné testy).
    const m = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 5, y: 3 } });
    const before = workCounts();
    const first = drawSection(m, h.sectionId);
    expect(drawSection(m, h.sectionId)).toBe(first);
    sectionStoreyLevels(m, h.sectionId);
    expect(workSince(before).sectionDrawing).toBe(1);
    const next = h.run('selection.move', { wallIds: [h.wallId], vector: { x: 300, y: 200 } });
    expect(drawSection(next, h.sectionId)).not.toEqual(first);
    h.editor.undo();
    expect(drawSection(h.editor.model, h.sectionId)).toEqual(first);
    expect(drawSection({ ...m, elements: { ...m.elements } }, h.sectionId)).toEqual(first);
  });

  it('fronta 31-1: neexistující řez hlásí chybu pokaždé', () => {
    const m = houseEditor().editor.model;
    expect(() => drawSection(m, 'x')).toThrow('neexistuje');
    expect(() => drawSection(m, 'x')).toThrow('neexistuje');
  });
});
