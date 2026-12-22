import { describe, expect, it } from 'vitest';
import { cellBounds } from './layout.ts';
import { nodeAt } from './edit.ts';
import { mergePart, rowOf, splitInRow } from './row.ts';
import { panel, split, type GridNode, type GridPath, type GridSplit } from './types.ts';

const M = 'maketa-editor-typu / 5.5';
const boundsAt =
  (g: GridNode, len = 1200) =>
  (path: GridPath) => {
    const n = nodeAt(g, path);
    return n.kind === 'split' ? cellBounds(n.sizes, len) : [];
  };
const cut = (g: GridNode, path: GridPath, at?: number, bar: number | null = null) => {
  const p = { path, dir: 'cols' as const, bar, ...(at ? { at } : {}) };
  // Hranice nového dělení (půlky) i dosavadní řady.
  return splitInRow(g, p, (x) => (x.length || g.kind === 'split' ? boundsAt(g)(x) : [0, 1200])) as GridSplit;
};

describe(`${M}: řada dílů`, () => {
  it(`${M}: třetina a půlka zbytku dají tři stejné díly „zbytek“ v jedné řadě`, () => {
    const a = cut(panel('fixed'), [], 400);
    expect(a.sizes).toEqual([400, null]);
    const b = cut(a, [1]);
    expect(b.children.map((c) => c.kind)).toEqual(['panel', 'panel', 'panel']);
    expect(b.sizes).toEqual([null, null, null]);
    // Zaokrouhlená třetina (347 + 347 + 346 z 1040 mm) jsou pořád stejné díly.
    const third = { path: [1], dir: 'cols' as const, bar: null, at: 347 };
    const g = split('cols', [panel('fixed'), panel('fixed')], [347, null]);
    expect((splitInRow(g, third, boundsAt(g, 1040)) as GridSplit).sizes).toEqual([null, null, null]);
    expect(cut(panel('fixed'), [], 600).sizes).toEqual([null, null]);
  });

  it(`${M}: ostatní díly si velikost podrží, zbytek zůstane jeden`, () => {
    const g = split('cols', [panel('turn'), panel('turn'), panel('turn')]);
    expect(cut(g, [2], 100).sizes).toEqual([400, 400, 100, null]);
    const fixed = split('cols', [panel('turn'), panel('turn')], [null, 500]);
    expect(cut(fixed, [1], 200).sizes).toEqual([null, 200, 300]);
    expect(() => cut(fixed, [1], 500)).toThrow('menší než pole');
  });

  it(`${M}: štulp v okně se sloupkem a příčka v řadě sloupků jsou dělení uvnitř dílu`, () => {
    const g = split('cols', [panel('turn'), panel('turn')]);
    expect(rowOf(g, [1], 'cols', null)).toEqual([]);
    expect(rowOf(g, [1], 'cols', 0)).toBeNull();
    expect(rowOf(g, [1], 'rows', null)).toBeNull();
    expect(rowOf({ ...g, bar: 0 }, [1], 'cols', 0)).toEqual([]);
    expect(rowOf({ ...g, bar: 90 }, [1], 'cols', null)).toEqual([]);
  });

  it(`${M}: zrušit díl ze tří dá jeho místo sousedovi, ze dvou zbude první pole`, () => {
    const g = split('cols', [panel('fixed'), panel('turn'), panel('tilt')], [300, 400, null]);
    const two = mergePart(g, [1], boundsAt(g)) as GridSplit;
    expect(two.sizes).toEqual([700, null]);
    expect(two.children).toEqual([g.children[0], g.children[2]]);
    expect((mergePart(g, [0], boundsAt(g)) as GridSplit).sizes).toEqual([700, null]);
    expect((mergePart(g, [2], boundsAt(g)) as GridSplit).sizes).toEqual([300, null]);
    expect(mergePart(two, [1], boundsAt(two))).toEqual(g.children[0]);
  });
});
