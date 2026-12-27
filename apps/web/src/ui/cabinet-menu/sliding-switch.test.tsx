// Nález uživatele 2026-12-26: z posuvných dveří jde v panelu přepnout na každý jiný druh čela, v Přidat i Nastavit.
import { frontCellRef, isSlideWing } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard, pickSpaces, prunePicks } from '../../session/cabinet-board.ts';
import { openMenuPage, type MenuTab } from '../../session/cabinet-menu.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { byId, installDom } from '../../testing/tiny-dom.ts';
import { remove } from '../cabinet-editor/editor-actions.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const P = 'nález uživatele 2026-12-26 / posuvné dveře → jiný druh';

const KINDS = ['dvL', 'dvP', 'dvPar', 'vyklop', 'sklop', 'vypln', 'otevrena'];

function rig(independent: boolean) {
  const r = menuRig(MenuPanel);
  if (independent) r.s.run('cabinet.setFrontsIndependent', { cabinetId: r.id, on: true });
  const draw = () => {
    prunePicks(r.s.model, r.c());
    r.draw();
  };
  return {
    ...r,
    draw,
    tap(...ids: string[]) {
      for (const id of ids) {
        r.click(`cm-fn-${id}`);
        draw();
      }
    },
    lit: (id: string) => byId(r.root, `cm-fn-${id}`).getAttribute('aria-pressed') === 'true',
    slide() {
      r.s.run('cabinet.setSliding', { cabinetId: r.id, sliding: {} });
      draw();
    },
    /** Vybere přihrádku 0, nebo první křídlo či čelo. */
    pick(what: 'space' | 'front', tab: MenuTab) {
      const b = r.c().boards.find((x) => isSlideWing(x)) ?? r.c().boards.find((x) => frontCellRef(x));
      if (what === 'space') pickSpaces(r.s, r.id, [[0]]);
      else pickBoard(r.s, r.id, b?.id ?? null);
      openMenuPage(r.s, r.c(), tab === 'nastavit' ? null : 'cela', tab);
      draw();
    },
    first: () =>
      r
        .c()
        .boards.flatMap((b) =>
          frontCellRef(b)?.path.join() === '0' ? [b.role + (b.hinge ? ` ${b.hinge}` : '')] : [],
        ),
  };
}

describe(P, () => {
  for (const independent of [false, true])
    for (const [what, tab] of [
      ['space', 'pridat'],
      ['front', 'pridat'],
      ['front', 'nastavit'],
    ] as const)
      it(`${P}: výplň → výklop → sklopná → dvířka → posuvné → výklop (${what}, ${tab}, nezávislá čela ${independent})`, () => {
        const r = rig(independent);
        r.pick(what, tab);
        r.tap('vypln');
        expect(r.first()).toEqual(['filler']);
        r.tap('vyklop');
        expect(r.first()).toEqual(['door top']);
        r.tap('sklop');
        expect(r.first()).toEqual(['door bottom']);
        r.tap('dvL');
        expect(r.first()).toEqual(['door left']);
        r.slide();
        r.pick(what, tab);
        expect(r.lit('posuvne')).toBe(true);
        expect(KINDS.filter(r.lit)).toEqual([]);
        const sliding = r.c();
        r.tap('vyklop');
        expect(r.c().sliding).toBeUndefined();
        expect(r.first()).toEqual(['door top']);
        r.s.undo();
        expect(r.c()).toEqual(sliding);
        r.draw();
      });

  it(`${P}: po výměně křídla zůstane vybrané nové čelo a jde hned zkusit další druh`, () => {
    for (const independent of [false, true]) {
      const r = rig(independent);
      r.slide();
      r.pick('front', 'nastavit');
      r.tap('vypln', 'vyklop', 'sklop');
      expect(r.first()).toEqual(['door bottom']);
      expect(r.lit('sklop')).toBe(true);
    }
  });

  it(`${P}: zásuvky přijdou za posuvné dveře a koš na přihrádce posuvné dveře nechá`, () => {
    const r = rig(false);
    r.slide();
    r.pick('space', 'pridat');
    // Zásuvky přibývají po jedné (pokyn uživatele 2026-12-27).
    r.tap('zasuvky', 'zasuvky');
    expect(r.first()).toEqual(['drawerFront', 'drawerFront']);
    expect(r.c().sliding).toBeDefined();
    remove(r.s, r.c());
    expect(r.first()).toEqual([]);
    expect(r.c().sliding).toBeDefined();
  });
});
