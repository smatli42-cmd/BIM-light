// Vkládání po jedné v levém panelu nábytku (připomínky uživatele 2026-12-11 / 9, 2026-12-12 a 2026-12-25): jeden klik =
// právě jedna deska, tyč, police nebo zásuvka a jeden krok Zpět; Sloučit ji zase ubere.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';
import { insideToolClick } from '../cabinet-editor/inside-tool.ts';
import { leavesOf } from '../cabinet-panel/summary.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const P = 'připomínka uživatele (nábytek 2026-12-12, po jedné)';

/** Prázdná skříň 2400 × 2200 v panelu; klik nástrojem do bodu čela (x, z v mm). */
function rig() {
  const r = menuRig(MenuPanel);
  r.s.run('cabinet.mergeSpace', { cabinetId: r.id, path: [] });
  r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'none', shelves: 0, rail: false });
  const v = new Viewport();
  v.resize(800, 800);
  Object.assign(v, { s: 0.3, ox: 0, oy: 700 });
  const count = (role: string) => r.c().boards.filter((b) => b.role === role).length;
  const paths = () => leavesOf(r.c()).map((l) => l.path.join('.'));
  const put = (fn: string, x: number, z: number) => {
    selectEditorTool(r.s, r.id as Id);
    pickSpaces(r.s, r.id, []);
    openMenuPage(r.s, r.c(), 'vnitrek', 'pridat');
    r.draw();
    r.click(`cm-${fn === 'sloucit' ? 'fn' : 'place'}-${fn}`);
    insideToolClick(r.s, r.id, 'front', v, v.toScreen({ x, y: z }));
    r.draw();
  };
  return { ...r, v, count, paths, put };
}

describe('vkládání po jedné v novém panelu', () => {
  it(`${P}: příčka a pevná police – jeden klik jedna deska a nástroj skončí, Sloučit ji ubere, Zpět vrátí`, () => {
    const r = rig();
    expect(r.paths()).toHaveLength(1);
    r.put('pricka', 1200, 1000);
    expect(r.paths()).toEqual(['0', '1']);
    expect(insideToolOf(r.id)).toBeNull();
    r.put('policeP', 1800, 1000);
    expect(r.paths()).toEqual(['0', '1.0', '1.1']);
    expect(r.count('shelfFixed')).toBe(1);
    r.s.undo();
    expect([r.paths(), r.count('shelfFixed')]).toEqual([['0', '1'], 0]);
    r.s.redo();
    r.put('sloucit', 1800, 1000);
    expect([r.paths(), r.count('shelfFixed')]).toEqual([['0', '1'], 0]);
  });

  it(`${P}: nastavitelná police – jeden klik jedna (ne dvě), počet v Nastavit po jedné přidá i ubere`, () => {
    const r = rig();
    r.put('policeN', 1200, 1000);
    expect(r.count('shelfAdjustable')).toBe(1);
    pickSpaces(r.s, r.id, [[]]);
    openMenuPage(r.s, r.c(), null, 'nastavit');
    r.draw();
    r.click('cm-shelves-plus');
    expect(r.count('shelfAdjustable')).toBe(2);
    r.click('cm-shelves-minus');
    r.click('cm-shelves-minus');
    expect(r.count('shelfAdjustable')).toBe(0);
  });

  it(`${P}: šatní tyč – jeden klik jedna tyč`, () => {
    const r = rig();
    r.put('tyc', 1200, 1000);
    expect(JSON.stringify(r.c().spaces).match(/"kind":"fixed"/g)).toHaveLength(1);
  });

  it('připomínka uživatele (skříně 2026-12-11 / 9): zásuvky po jedné – počet přidá i ubere jednu, Otevřená čelo sundá', () => {
    const r = rig();
    pickSpaces(r.s, r.id, [[]]);
    openMenuPage(r.s, r.c(), 'cela', 'pridat');
    r.draw();
    r.click('cm-fn-zasuvky');
    const n = r.count('drawerFront');
    expect(n).toBeGreaterThan(0);
    r.click('cm-drawers-plus');
    expect(r.count('drawerFront')).toBe(n + 1);
    r.click('cm-drawers-minus');
    expect(r.count('drawerFront')).toBe(n);
    r.click('cm-fn-otevrena');
    expect(r.count('drawerFront')).toBe(0);
  });

  it(`${P}: dvířka vlevo, vpravo a pár – jedno křídlo, nebo dvě`, () => {
    const r = rig();
    pickSpaces(r.s, r.id, [[]]);
    openMenuPage(r.s, r.c(), 'cela', 'pridat');
    r.draw();
    const after = (fn: string) => (r.click(`cm-fn-${fn}`), r.count('door'));
    expect(['dvL', 'dvPar', 'dvP', 'otevrena'].map(after)).toEqual([1, 2, 1, 0]);
  });
});
