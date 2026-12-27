// Průchod nábytkem 3 (schválené návrhy 2026-12-27) v levém menu: rohy desky číslem, lamely u vybrané desky, Moje atypy
// a hledání „přesah“, odlišené Seskupit a Vytvořit sestavu.
import { boardCorners, type Board } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { groupActionNote } from '../../session/assembly-group.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { pickedBoardOf } from '../../session/cabinet-board.ts';
import { setNewFurniture } from '../../session/new-furniture.ts';
import { Session } from '../../session/session.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { OFFERS } from './catalog.ts';
import { searchFns } from './search.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { NewPanel } = await import('./new/NewPanel.tsx');
const { AssemblyButtons } = await import('../assembly/AssemblyInfo.tsx');
const P = 'průchod nábytkem 3';

const type = (root: El, testid: string, value: string) => {
  const el = byId(root, testid);
  (el as unknown as { value: string }).value = value;
  for (const k of ['input', 'change', 'blur']) act(() => fire(el, k));
};

describe(P, () => {
  it(`${P} / zaoblení rohů: číslo na jeden roh i na všechny, 0 vrátí obdélník`, () => {
    const r = menuRig(MenuPanel);
    r.show('bok', 'pridat');
    openMenuPage(r.s, r.c(), 'hrany', 'pridat');
    r.draw();
    const b = () => r.c().boards.find((x) => x.id === pickedBoardOf(r.id)) as Board;
    const radii = () => boardCorners(b()).map((k) => k.radius);
    type(r.root, 'board-corner-2', '120');
    r.draw();
    expect(radii()).toEqual([0, 0, 120, 0]);
    type(r.root, 'board-corner-all', '40');
    r.draw();
    expect(radii()).toEqual([40, 40, 40, 40]);
    // Oblý roh nemá vlastní pole profilu, jde s hranami vedle sebe.
    expect(ids(r.root).filter((x) => x.startsWith('edge-profile-'))).toHaveLength(4);
    type(r.root, 'board-corner-all', '0');
    expect(b().outline).toBeUndefined();
  });

  it(`${P} / lamely: nabídnou se u příčky, boku i desky a předvolí vnější stranu`, () => {
    for (const k of ['pricka', 'bok', 'deska'] as const) expect(OFFERS[k].fns).toContain('lamely');
    const r = menuRig(MenuPanel);
    r.show('bok', 'pridat');
    openMenuPage(r.s, r.c(), 'lamely', 'pridat');
    r.draw();
    act(() => fire(byId(r.root, 'cm-slats-add'), 'click'));
    const b = r.c().boards.find((x) => x.id === pickedBoardOf(r.id)) as Board;
    const face = b.x > 1000 ? 'back' : 'front';
    expect(r.c().slatClads?.[0]?.host).toEqual({ kind: 'board', id: b.id, face });
  });

  it(`${P} / nabídka: Moje atypy jsou v každé záložce a v Sestavách první, hledání zná „přesah“`, () => {
    const s = new Session();
    const root = new El('div');
    const tiles = (p: object) => {
      setNewFurniture(s, p);
      act(() => render(<NewPanel s={s} />, root as never));
      return ids(root).filter((x) => /^cm-new-(d_|satni)/.test(x));
    };
    for (const tab of ['skrine', 'stoly', 'sezeni', 'sestavy'])
      expect(
        tiles({ tab }).filter((x) => x === 'cm-new-d_atyp'),
        tab,
      ).toHaveLength(1);
    expect(tiles({ tab: 'sestavy' })[0]).toBe('cm-new-d_atyp');
    expect(tiles({ query: 'přesah' })).toEqual(expect.arrayContaining(['cm-new-d_sestava', 'cm-new-d_pult']));
    const r = menuRig(MenuPanel);
    expect(searchFns(r.s, r.c(), 'přesah').map((f) => f.id)).toContain('pracDeska');
  });

  it(`${P} / názvy: Seskupit do sestavy, do skupiny a Vytvořit sestavu mají pod sebou větu, čím se liší`, () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0];
    for (const x of [0, 1000])
      s.run('cabinet.create', { storeyId, point: { x, y: 0 }, width: 800, height: 900, depth: 600 });
    const cabinets = Object.values(s.model.cabinets);
    const own = cabinets.map((c) => c.id);
    const free = groupActionNote(s.model, own);
    s.run('assembly.create', { memberIds: [own[0]] });
    expect(free).toContain('jednoho nábytku');
    expect(groupActionNote(s.model, own)).toContain('samostatný');
    const root = new El('div');
    act(() => render(<AssemblyButtons s={s} cabinets={cabinets.slice(1)} />, root as never));
    expect(ids(root)).toEqual(expect.arrayContaining(['assembly-create', 'assembly-create-note']));
  });
});
