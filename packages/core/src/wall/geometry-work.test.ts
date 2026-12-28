// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Model } from '../model/types.ts';
import { wallGrid } from '../testing/wall-grid.ts';
import { allWallGeometry, wallGeometry } from './geometry.ts';
import { allWalls } from './queries.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';

const grid = wallGrid(6, 5);
/** Čerstvý model: vlastní tabulka prvků, takže ho nezná žádná mezipaměť (ani podle částí stavby, 11-2). */
const copy = (m: Model): Model => ({ ...m, elements: { ...m.elements } });

describe('fronta 01-7: náhled tažení', () => {
  it('fronta 01-7: geometrie stěny se v jednom modelu sestaví jednou, po změně prvků znovu', () => {
    const m = copy(grid.editor.model);
    const w = allWalls(m)[3];
    if (!w) throw new Error('stěna');
    const before = workCounts();
    const g = wallGeometry(m, w);
    expect(wallGeometry(m, w)).toBe(g);
    expect(wallGeometry(m, w, Number.NEGATIVE_INFINITY)).toEqual(g);
    expect(workSince(before).wallBuild).toBe(2);
    // Nový model se stejnou stavbou (třeba po kótě) sdílí výsledek (fronta 11-2).
    expect(wallGeometry({ ...m }, w)).toBe(g);
    expect(workSince(before).wallBuild).toBe(2);
    expect(wallGeometry(copy(m), w)).toEqual(g);
    expect(workSince(before).wallBuild).toBe(3);
  });

  it('fronta 01-7: náhled posunu stěny ukázkového domu sestaví každou stěnu nejvýš dvakrát', () => {
    const h = houseEditor();
    const before = workCounts();
    const m = h.editor.preview('selection.move', { wallIds: [h.wallId], vector: { x: 13, y: 7 } });
    expect(m).not.toBeNull();
    // S rovinou řezu a bez otvorů (místnosti); dřív se táž stěna počítala pro každou desku a místnost znovu.
    expect(workSince(before).wallBuild).toBeLessThanOrEqual(2 * allWalls(h.editor.model).length);
  });

  it('fronta 01-7: náhled, příkaz a Zpět dají stejnou geometrii jako čerstvý výpočet', () => {
    const h = houseEditor();
    const start = h.editor.model;
    const all = (m: Model) => [...allWallGeometry(m).values()].map((g) => g.outline);
    const was = all(start);
    const move = { wallIds: [h.wallId], vector: { x: 40, y: 25 } };
    const preview = h.editor.preview('selection.move', move);
    const after = h.run('selection.move', move);
    expect(all(after)).toEqual(all(preview as Model));
    expect(all(after)).not.toEqual(was);
    h.editor.undo();
    expect(all(h.editor.model)).toEqual(was);
    h.editor.redo();
    expect(all(h.editor.model)).toEqual(all(copy(after)));
  });
});
