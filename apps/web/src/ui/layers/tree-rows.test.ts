// Řádky panelu Vrstvy bez DOM (docs/maketa-panel-hladin.md, pravidla 8 a 14, Klávesnice): co je vidět při
// rozbalení a hledání, skok na písmeno, rozsah řádků a klávesy.
import { createEmptyProject, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { rowKey, type KeyLike } from './row-keys.ts';
import { stateTip } from './texts.ts';
import {
  allLayerIds,
  layersWord,
  rowByLetter,
  rowRange,
  searchTerm,
  shownBySearch,
  treeRows,
  type TreeRow,
} from './tree-rows.ts';
import { edgeStep, rowAt } from './use-column-drag.ts';

const M = 'maketa-panel-hladin';
const d = createEmptyProject(sequentialIds()).display;
const idOf = (name: string) => Object.values(d.layers).find((l) => l.name === name)!.id;
const rows = (open: readonly string[] = [], annotations = true) => {
  const set = new Set<Id>(open.map(idOf));
  return treeRows(d, { annotations, shown: null, isOpen: (id) => set.has(id) });
};
const names = (list: readonly TreeRow[]) => list.map((r) => r.layer.name);
const at = (list: readonly TreeRow[], name: string) => names(list).indexOf(name);
const press = (key: string, more: Partial<KeyLike> = {}): KeyLike => ({
  key,
  code: '',
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...more,
});

describe(`${M} / pravidlo 8`, () => {
  it(`${M} / pravidlo 8: sbalený strom má jen kořeny a pod nimi oddíl Skupiny anotací; rozbalený i třetí úroveň`, () => {
    const roots = rows();
    expect(roots.every((r) => r.depth === 0)).toBe(true);
    expect(roots.filter((r) => r.part === 'groups').map((r) => r.layer.name)).toContain('Kresba 2D');
    const deep = rows(['Anotace', 'Značky řezů']);
    expect(deep[at(deep, 'Řezy nábytku')]).toMatchObject({ depth: 2, parentId: idOf('Značky řezů') });
  });

  it(`${M} / beze změny: ve 3D strom bez Anotací a bez skupin anotací`, () => {
    const three = names(rows([], false));
    expect(three).toContain('Šrafy');
    expect(three).not.toContain('Anotace');
    expect(three).not.toContain('Kresba 2D');
  });
});

it(`${M} / pravidlo 6: Všechny vrstvy = i sbalené podkategorie a skupiny anotací`, () => {
  const all = new Set(allLayerIds(d, true));
  expect(all.size).toBe(Object.keys(d.layers).length);
  expect(allLayerIds(d, false)).not.toContain(idOf('Kóty'));
});

it(`${M} / pravidlo 14: hledání „řez“ nechá shody, jejich rodiče a podkategorie; synonymum hladina`, () => {
  const shown = shownBySearch(d, searchTerm(' ŘEZ '))!;
  const list = names(treeRows(d, { annotations: true, shown, isOpen: () => true }));
  expect(list).toEqual(expect.arrayContaining(['Šrafy', 'Spárořez', 'Anotace', 'Stavební řezy']));
  expect(list).not.toContain('Dveře');
  expect(searchTerm('Popiska')).toBe('popis');
  expect(shownBySearch(d, '')).toBeNull();
});

describe(`${M} / Klávesnice`, () => {
  const open = rows(['Nábytek']);
  const row = at(open, 'Nábytek');

  it(`${M} / Klávesnice: písmeno skočí na další vrstvu, háček nevadí, dokola`, () => {
    const s = rowByLetter(open, 0, 's');
    expect(names(open)[s]).toBe('Střechy');
    expect(names(open)[rowByLetter(open, at(open, 'Situace'), 's')]).toBe('Šrafy');
    expect(rowByLetter(open, 0, 'x')).toBe(-1);
  });

  it(`${M} / Klávesnice: → rozbalí nebo jde na první podkategorii, ← sbalí nebo jde na rodiče`, () => {
    expect(rowKey(press('ArrowRight'), open, row)).toEqual({ kind: 'focus', index: row + 1, extend: false });
    expect(rowKey(press('ArrowLeft'), open, row)).toMatchObject({ kind: 'collapse' });
    expect(rowKey(press('ArrowLeft'), open, row + 1)).toMatchObject({ kind: 'focus', index: row });
    expect(rowKey(press('ArrowRight'), rows(), 0)).toMatchObject({ kind: 'expand' });
  });

  it(`${M} / Klávesnice: 1, 2, 3 podle místa na klávesnici (česká bez Shiftu píše + ě š)`, () => {
    expect(rowKey(press('š', { code: 'Digit3' }), open, 0)).toEqual({ kind: 'mode', mode: 'hidden' });
    expect(rowKey(press('2', { code: 'Numpad2' }), open, 0)).toEqual({ kind: 'mode', mode: 'halftone' });
  });

  it(`${M} / Klávesnice: Shift + ↓ rozšíří výběr, Delete nic nesmaže, Ctrl + Z patří programu`, () => {
    expect(rowKey(press('ArrowDown', { shiftKey: true }), open, 0)).toEqual({
      kind: 'focus',
      index: 1,
      extend: true,
    });
    expect(rowKey(press('Delete'), open, 0)).toEqual({ kind: 'none' });
    expect(rowKey(press('z', { ctrlKey: true }), open, 0)).toBeNull();
    expect(rowKey(press('f', { ctrlKey: true }), open, 0)).toEqual({ kind: 'search' });
    expect(rowKey(press('Tab'), open, 0)).toBeNull();
  });
});

it(`${M} / pravidlo 4: rozsah tažení nezáleží na směru, řádek podle výšky, za okrajem se seznam posouvá`, () => {
  const list = rows();
  expect(rowRange(list, 4, 2)).toEqual(rowRange(list, 2, 4));
  expect(rowRange(list, 2, 4)).toHaveLength(3);
  expect([-5, 0, 35, 500].map((y) => rowAt([0, 31, 62], y))).toEqual([0, 0, 1, 2]);
  expect([95, 200, 405].map((y) => edgeStep(y, 100, 400))).toEqual([-1, 0, 1]);
  expect([1, 4, 5].map(layersWord)).toEqual(['1 vrstva', '4 vrstvy', '5 vrstev']);
});

it(`${M} / pravidla 3 a 15: bubliny smíšeného rodiče a zešedlé podkategorie`, () => {
  const parent = d.layers[idOf('Nábytek')]!;
  const st = {
    mode: 'normal',
    hiddenBy: null,
    greyBy: null,
    mixed: { hidden: 1 },
    uniform: false,
    locked: false,
    lockedBy: null,
  } as const;
  expect(stateTip('normal', st, false)).toEqual({
    text: 'Normální · 1 podkategorie skrytá',
    small: 'druhý klik sjednotí podkategorie',
  });
  expect(stateTip('normal', { ...st, mixed: {}, uniform: true, greyBy: parent }, false).text).toBe(
    'Šedá kvůli Nábytek',
  );
  expect(stateTip('halftone', st, false).text).toBe('Šedá – barva prolnutá s bílou, pero zůstane');
});
