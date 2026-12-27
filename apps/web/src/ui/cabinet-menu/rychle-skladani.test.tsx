// Pokyn uživatele 2026-12-27: „tak se udělala vždy po kliknutí na ikonu doprostřed a každým dalším kliknutím se přidala
// další … s ctrl se ubrala a vždy se udělaly symetricky“ – ikony levého panelu a palety zkratek.
import { laidSpaces, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { pickBoard, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { menuStage } from './stage.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { ShortcutPalette } = await import('./ShortcutPalette.tsx');
const P = 'pokyn uživatele 2026-12-27 / rychlé skládání';
const CTRL = { ctrlKey: true };
const SHIFT = { shiftKey: true };

/** Prázdná nedělená skříň s otevřenou skupinou; paleta zkratek vedle. */
function rig(page = 'vnitrek') {
  const r = menuRig(MenuPanel);
  r.s.run('cabinet.mergeSpace', { cabinetId: r.id, path: [] });
  r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'none', shelves: 0, rail: false });
  r.show('nic', 'pridat', page);
  const root = new El('div');
  const pal = (testid: string, keys: Record<string, unknown> = {}) => {
    act(() => render(<ShortcutPalette s={r.s} c={r.c()} />, root as never));
    fire(byId(root, testid), 'click', keys);
    act(() => render(<ShortcutPalette s={r.s} c={r.c()} />, root as never));
    r.draw();
  };
  const spaces = () => laidSpaces(r.c()).spaces;
  const widths = () => spaces().map((x) => Math.round(x.rect.x1 - x.rect.x0));
  const n = (role: string) => r.c().boards.filter((b) => b.role === role).length;
  const texts = () => r.s.toasts.map((t) => t.text);
  const pick = (path: number[]) => (pickSpaces(r.s, r.id as Id, [path]), r.draw());
  return { ...r, pal, palIds: () => ids(root), spaces, widths, n, texts, pick };
}

describe(`${P}: ikony panelu`, () => {
  it(`${P} 1, 2: tři kliky na Příčku = čtyři stejné přihrádky, stránka zůstane a žádný nástroj se nezapne`, () => {
    const r = rig();
    for (let i = 0; i < 3; i++) r.click('cm-fn-pricka');
    expect(r.spaces()).toHaveLength(4);
    expect(new Set(r.widths()).size).toBe(1);
    expect(insideToolOf(r.id)).toBeNull();
    expect(menuOf(r.c()).page).toBe('vnitrek');
    r.s.undo();
    expect(r.spaces()).toHaveLength(3);
  });

  it(`${P} 1: vybraná přihrádka se rozdělí, výběr zůstane a další klik pokračuje v téže řadě`, () => {
    const r = rig();
    r.click('cm-fn-pricka');
    r.pick([1]);
    r.click('cm-fn-pricka');
    r.click('cm-fn-pricka');
    expect(r.spaces().map((x) => x.path.join('.'))).toEqual(['0', '1.0', '1.1', '1.2']);
    expect(new Set(r.widths().slice(1)).size).toBe(1);
    expect(pickedSpacesOf(r.id)).toEqual([[1]]);
  });

  it(`${P} 3, 6: police pevná, nastavitelná, výsuvná a tyč přibudou klikem po jedné`, () => {
    const r = rig();
    r.click('cm-fn-policeN');
    r.click('cm-fn-policeN');
    r.click('cm-fn-policeV');
    r.click('cm-fn-tyc');
    expect(r.spaces()[0]?.panel).toMatchObject({ shelves: 2, pullOuts: 1, rails: [{ kind: 'fixed' }] });
    const q = rig();
    q.click('cm-fn-policeP');
    q.click('cm-fn-policeP');
    expect(q.n('shelfFixed')).toBe(2);
  });

  it(`${P} 4: Ctrl i Shift + klik ubere jednu, na nule to program řekne`, () => {
    const r = rig();
    for (let i = 0; i < 3; i++) r.click('cm-fn-pricka');
    r.click('cm-fn-pricka', CTRL);
    expect(new Set(r.widths()).size).toBe(1);
    expect(r.spaces()).toHaveLength(3);
    r.click('cm-fn-pricka', SHIFT);
    r.click('cm-fn-pricka', CTRL);
    expect(r.spaces()).toHaveLength(1);
    const before = r.s.model;
    r.click('cm-fn-pricka', CTRL);
    expect(r.s.model).toBe(before);
    expect(r.texts().at(-1)).toContain('není co ubrat');
  });

  it(`${P} 5: u ikony je po vložení počet a „−“, které ubere bez klávesy`, () => {
    const r = rig();
    expect(r.ids()).not.toContain('cm-less-policeN');
    r.click('cm-fn-policeN');
    r.click('cm-fn-policeN');
    expect(byId(r.root, 'cm-less-policeN').getAttribute('aria-label')).toContain('teď 2');
    r.click('cm-less-policeN');
    r.click('cm-less-policeN');
    expect(r.ids()).not.toContain('cm-less-policeN');
  });

  it(`${P} 10: bublina ikony říká klik i ubrání`, () => {
    const r = rig();
    expect(byId(r.root, 'cm-fn-pricka').getAttribute('title')).toMatch(/klik přidá.*Ctrl nebo Shift \+ klik/);
  });
});

describe(`${P}: čela, úchytky, lišty`, () => {
  it(`${P} 6: zásuvky +1 / −1, poslední ubraná = bez čela`, () => {
    const r = rig('cela');
    r.click('cm-fn-zasuvky');
    r.click('cm-fn-zasuvky');
    expect(r.n('drawerFront')).toBe(2);
    r.click('cm-fn-zasuvky', CTRL);
    expect(r.n('drawerFront')).toBe(1);
    r.click('cm-less-zasuvky');
    expect([r.n('drawerFront'), r.spaces()[0]?.panel.front]).toEqual([0, 'none']);
    r.click('cm-fn-zasuvky', CTRL);
    expect(r.texts().at(-1)).toContain('není co ubrat');
  });

  it(`${P} 6: pár dvířek → Ctrl jedno křídlo → Ctrl otevřená`, () => {
    const r = rig('cela');
    r.click('cm-fn-dvPar');
    expect(r.n('door')).toBe(2);
    r.click('cm-less-dvPar');
    expect(r.n('door')).toBe(1);
    r.click('cm-fn-dvPar', SHIFT);
    expect(r.n('door')).toBe(0);
  });

  it(`${P} 6: rozdělit jen dvířka – tři stejná nad sebou, ubrat zpět`, () => {
    const r = rig('cela');
    r.click('cm-fn-dvL');
    r.click('cm-fn-jenDv');
    r.click('cm-fn-jenDv');
    const h = r.c().boards.filter((b) => b.role === 'door');
    expect([h.length, r.n('shelfFixed')]).toEqual([3, 0]);
    r.click('cm-less-jenDv');
    r.click('cm-less-jenDv');
    expect(r.n('door')).toBe(1);
  });

  it(`${P} 6: rozdělit jen vybraná dvířka zůstane u nich i po dalším kliku`, () => {
    const r = rig('cela');
    r.click('cm-fn-dvL');
    pickBoard(r.s, r.id, r.c().boards.find((b) => b.role === 'door')?.id ?? '');
    openMenuPage(r.s, r.c(), 'cela', 'pridat');
    r.draw();
    r.click('cm-fn-jenDv');
    r.click('cm-fn-jenDv');
    expect(r.n('door')).toBe(3);
    expect(menuOf(r.c()).page).toBe('cela');
  });

  it(`${P} 6: úchytka Ctrl + klikem zmizí, lišty se ubírají po jedné`, () => {
    const r = rig('cela');
    r.click('cm-fn-dvL');
    r.show('nic', 'pridat', 'uchytky');
    r.click('cm-fn-uch_madlo');
    expect(r.spaces()[0]?.panel.handle).toBeDefined();
    r.click('cm-fn-uch_madlo', CTRL);
    expect(r.spaces()[0]?.panel.handle).toBeUndefined();
    r.show('nic', 'pridat', 'listy');
    r.click('cm-fn-listaL');
    r.click('cm-fn-listaP');
    expect(r.n('filler')).toBe(2);
    r.click('cm-less-listyV');
    expect(r.n('filler')).toBe(1);
    r.click('cm-fn-listaL', CTRL);
    expect(r.n('filler')).toBe(0);
  });
});

describe(`${P}: paleta zkratek`, () => {
  it(`${P} 1, 5: ikona palety přidá totéž, ukáže − a kresba je bez dvířek`, () => {
    const r = rig();
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'doors' });
    r.show('nic', 'pridat');
    expect(menuStage(r.c())).toBe('rozmery');
    r.pal('cm-pal-pricka');
    r.pal('cm-pal-pricka');
    expect(new Set(r.widths()).size).toBe(1);
    expect(r.spaces()).toHaveLength(3);
    expect(menuStage(r.c())).toBe('vnitrek');
    expect(r.palIds().filter((x) => x.startsWith('cm-pal-less'))).toEqual(['cm-pal-less-pricka']);
    r.pal('cm-pal-less-pricka');
    r.pal('cm-pal-pricka', CTRL);
    expect(r.spaces()).toHaveLength(1);
  });

  it(`${P} 1: vybraná příčka přidá do své řady; po ubrání poslední zůstane vybraná její přihrádka`, () => {
    const r = rig();
    r.pal('cm-pal-pricka');
    const bar = r.c().boards.find((b) => b.gen === 'bar:r:0');
    pickBoard(r.s, r.id, bar?.id ?? '');
    r.pal('cm-pal-pricka');
    expect(r.spaces()).toHaveLength(3);
    r.pal('cm-pal-pricka', CTRL);
    r.pal('cm-pal-pricka', CTRL);
    expect([r.spaces().length, pickedSpacesOf(r.id)]).toEqual([1, [[]]]);
  });

  it(`${P} 1: s vybraným bokem dělené skříně program řekne, ať se klikne na přihrádku`, () => {
    const r = rig();
    r.pal('cm-pal-pricka');
    pickBoard(r.s, r.id, r.c().boards.find((b) => b.gen === 'side-l')?.id ?? '');
    r.pal('cm-pal-pricka');
    expect(r.spaces()).toHaveLength(2);
    expect(r.texts().at(-1)).toContain('klikni v kresbě na přihrádku');
  });
});
