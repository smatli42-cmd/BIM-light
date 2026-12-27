// Průchod nábytkem 27. 12. 2026, body 7 a 8: kóty vybrané přihrádky v čele a řezu, varování s odkazem na dílec.
import type { Id } from '@bim-light/core';
import { expect, it } from 'vitest';
import { pickBoard, pickedBoardsOf, pickSpaces } from '../../session/cabinet-board.ts';
import { hotBoardOf } from '../../session/cabinet-hot.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { pickedSpaceDims } from './space-dims.ts';

installDom();
const { MenuPanel } = await import('../cabinet-menu/MenuPanel.tsx');
const { warnParts } = await import('../cabinet-menu/warn-text.tsx');
const P = 'průchod nábytkem 2026-12-27';

it(`${P} / světlost 7: jediná vybraná přihrádka má v čele šířku a výšku, v řezu výšku; půdorys nic`, () => {
  const r = menuRig(MenuPanel);
  pickSpaces(r.s, r.id, [[1, 1]]);
  const dims = (kind: 'front' | 'section' | 'plan') =>
    pickedSpaceDims(r.s.model, r.c(), kind).map((d) => [d.dir, d.target]);
  expect(dims('front')).toEqual([
    ['h', { kind: 'space', path: [1] }],
    ['v', { kind: 'space', path: [1, 1] }],
  ]);
  expect(dims('section')).toEqual([['v', { kind: 'space', path: [1, 1] }]]);
  expect(dims('plan')).toEqual([]);
  pickSpaces(r.s, r.id, [[0], [2]]);
  expect(dims('front')).toEqual([]);
});

it(`${P} / varování 8: odkaz má jen dílec, který skříň opravdu má`, () => {
  const c = menuRig(MenuPanel).c();
  const id = c.boards[0]?.id ?? '';
  const parts = warnParts(c, `Police ${id}, d999: rozpětí 964 mm, pro DTD 18`);
  expect(parts.filter((x) => x.board).map((x) => x.text)).toEqual([id]);
  expect(parts.map((x) => x.text).join('')).toBe(`Police ${id}, d999: rozpětí 964 mm, pro DTD 18`);
});

it(`${P} / varování 8: najetí dílec zvýrazní, klik ho vybere a druhý klik výběr nezruší`, () => {
  const r = menuRig(MenuPanel);
  const made = r.s.run('cabinet.setCorpus', { cabinetId: r.id as Id, width: 4400 });
  expect(made.ok).toBe(true);
  pickBoard(r.s, r.id, null);
  r.draw();
  const link = r.ids().find((x) => x.startsWith('warn-board-')) ?? '';
  const board = link.replace('warn-board-', '');
  expect(r.c().boards.some((b) => b.id === board)).toBe(true);
  fire(byId(r.root, link), 'mouseenter');
  expect(hotBoardOf(r.id)).toBe(board);
  fire(byId(r.root, link), 'mouseleave');
  expect(hotBoardOf(r.id)).toBeNull();
  r.click(link);
  r.click(link);
  expect(pickedBoardsOf(r.id)).toEqual([board]);
});
