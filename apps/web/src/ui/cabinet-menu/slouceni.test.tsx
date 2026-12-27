// Sloučit přihrádky v panelu (připomínka uživatele 2026-12-27): jen vybrané, popisek řekne co zmizí, Delete příčky
// sloučí, akce je i na záložce Přidat a v hledání.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, installDom, type El } from '../../testing/tiny-dom.ts';
import { remove } from '../cabinet-editor/editor-actions.ts';
import { leavesOf } from '../cabinet-panel/summary.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { searchFns } = await import('./search.ts');
const P = 'připomínka 2026-12-27 / sloučit přihrádky';

/** Skříň se třemi stejnými sloupci. */
function rig() {
  const r = menuRig(MenuPanel);
  r.show('nic', 'pridat', null);
  r.s.run('cabinet.mergeSpace', { cabinetId: r.id, path: [] });
  r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'none', shelves: 0, rail: false });
  r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [], dir: 'cols', count: 3 });
  const pick = (tab: 'pridat' | 'nastavit', ...paths: number[][]) => {
    pickBoard(r.s, r.id as Id, null);
    pickSpaces(r.s, r.id as Id, paths);
    r.draw();
    r.click(`cm-tab-${tab}`);
  };
  const bars = () => r.c().boards.filter((b) => b.gen?.startsWith('bar:'));
  const bar = (tab: 'pridat' | 'nastavit') => {
    pickBoard(r.s, r.id as Id, bars()[0]?.id ?? null);
    r.draw();
    r.click(`cm-tab-${tab}`);
  };
  const n = () => leavesOf(r.c()).length;
  const words = (e: El): string => e.data + e.childNodes.map(words).join('');
  const text = (id: string) => words(byId(r.root, id));
  return { ...r, pick, bars, bar, n, text };
}

describe(P, () => {
  it.each([
    ['nastavit', 'cm-join'],
    ['pridat', 'cm-fn-sloucit'],
  ] as const)(`${P} 1, 3: záložka %s – dvě vybrané ze tří se sloučí, výsledek je vybraný`, (tab, id) => {
    const r = rig();
    r.pick(tab, [1], [0]);
    expect(r.text(id)).toContain('vybrané');
    r.click(id);
    expect([r.n(), r.bars().length]).toEqual([2, 1]);
    expect(pickedSpacesOf(r.id)).toEqual([[0]]);
    r.s.undo();
    expect(r.n()).toBe(3);
  });

  it(`${P} 1: jediná vybraná – popisek řekne, že zmizí celé dělení; nesousední hláška`, () => {
    const r = rig();
    r.pick('nastavit', [0], [2]);
    r.click('cm-join');
    expect(r.s.toasts.at(-1)?.text).toMatch(/nesousedí/);
    expect(r.n()).toBe(3);
    r.pick('nastavit', [0]);
    expect(r.text('cm-join')).toBe('Zrušit celé dělení (3 přihrádky)');
    r.click('cm-join');
    expect(r.n()).toBe(1);
  });

  it(`${P} 2: Delete i koš u příčky sloučí přihrádky, Odebrat jen desku je nechá rozdělené`, () => {
    const r = rig();
    r.bar('nastavit');
    remove(r.s, r.c());
    expect([r.n(), r.bars().length]).toEqual([2, 1]);
    r.s.undo();
    r.bar('nastavit');
    r.click('cm-delete');
    expect(r.n()).toBe(2);
    r.s.undo();
    r.bar('nastavit');
    r.click('cm-bar-bare');
    expect([r.n(), r.bars().length]).toEqual([3, 1]);
  });

  it.each([
    ['nastavit', 'cm-bar-join'],
    ['pridat', 'cm-fn-sloucit'],
  ] as const)(`${P} 3: u vybrané příčky (%s) Sloučit přihrádky hned, bez nástroje`, (tab, id) => {
    const r = rig();
    r.bar(tab);
    r.click(id);
    expect(r.n()).toBe(2);
    expect(insideToolOf(r.id)).toBeNull();
  });

  it(`${P} 3: zdvojená příčka s jednou vybranou deskou – Sloučit přihrádky odebere obě`, () => {
    const r = rig();
    r.s.run('cabinet.doubleBar', { cabinetId: r.id, path: [], double: true });
    expect(r.bars()).toHaveLength(4);
    r.bar('nastavit');
    r.click('cm-bar-join');
    expect([r.n(), r.bars().length]).toEqual([2, 2]);
  });

  it(`${P} 2: když příčku smazat nejde, zůstane i zbytek výběru`, () => {
    const r = rig();
    for (const i of [0, 1])
      r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [i], dir: 'rows', count: 2 });
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [2], rail: true });
    const wall = r.bars().find((b) => b.gen === 'bar:r:0')?.id ?? '';
    pickBoard(r.s, r.id as Id, 'rail:2:t1');
    pickBoard(r.s, r.id as Id, wall, true);
    const before = JSON.stringify(r.c());
    remove(r.s, r.c());
    expect(JSON.stringify(r.c())).toBe(before);
    expect(r.s.toasts.at(-1)?.text).toMatch(/Odebrat jen desku/);
  });

  it.each(['sloučit', 'spojit', 'zrušit příčku', 'smazat příčku'])(`${P} 3: hledání zná „%s“`, (q) => {
    const r = rig();
    expect(searchFns(r.s, r.c(), q).map((f) => f.id)).toContain('sloucit');
  });
});
