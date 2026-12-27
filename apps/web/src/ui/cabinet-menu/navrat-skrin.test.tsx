// Pokyn uživatele 2026-12-27: „staré by neměly mizet“ – zkratky editoru skříně, které přestavba panelu (0206daf8e)
// schovala hlouběji nebo zrušila, zase fungují jedním klikem.
import {
  autoDimKeys,
  frontFields,
  handleInfo,
  laidSpaces,
  MAX_FILLER,
  type Board,
  type Cabinet,
  type Id,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { menuRig, type Picked } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { PICK_FRONT } = await import('./targets-fronts.ts');
const { press } = await import('./targets.ts');
const N = 'pokyn uživatele 2026-12-27 / návrat skříně';
const CTRL = { ctrlKey: true };

function rig(what: Picked = 'nic', page: string | null = null, tab: 'pridat' | 'nastavit' = 'pridat') {
  const r = menuRig(MenuPanel);
  r.show(what, tab, page);
  const fronts = () => frontFields(r.c()).map((f) => f.cell.front);
  const spaces = () => laidSpaces(r.c()).spaces;
  const widths = () => spaces().map((x) => Math.round(x.rect.x1 - x.rect.x0));
  const texts = () => r.s.toasts.map((t) => t.text);
  const pickPaths = (...paths: number[][]) => (pickSpaces(r.s, r.id as Id, paths), r.draw());
  /** Skříň bez dělení a bez obsahu. */
  const empty = () => {
    r.s.run('cabinet.mergeSpace', { cabinetId: r.id, path: [] });
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'none', shelves: 0, rail: false });
    r.draw();
  };
  return { ...r, fronts, spaces, widths, texts, pickPaths, empty };
}
const all = (list: readonly string[], v: string) => list.length > 1 && list.every((x) => x === v);

describe(`${N} 1: čelo bez výběru`, () => {
  it.each([
    ['dvL', 'door'],
    ['dvP', 'door'],
    ['dvPar', 'doors'],
    ['vypln', 'filler'],
    ['otevrena', 'none'],
    ['zasuvky', 'drawers'],
  ])(`${N} 1: %s dostane celá skříň jedním klikem a jedním krokem Zpět`, (fn, front) => {
    const r = rig('nic', 'cela');
    expect(pickedSpacesOf(r.id)).toEqual([]);
    const before = JSON.stringify(r.c().spaces);
    r.click(`cm-fn-${fn}`);
    expect(all(r.fronts(), front)).toBe(true);
    expect(pickedSpacesOf(r.id)).toEqual([]);
    r.s.undo();
    expect(JSON.stringify(r.c().spaces)).toBe(before);
  });

  it(`${N} 1: vybraná přihrádka má přednost, ostatní čela zůstanou`, () => {
    const r = rig('zasuvky', 'cela');
    const before = r.fronts();
    r.click('cm-fn-vypln');
    expect(r.fronts().filter((x, i) => x !== before[i])).toEqual(['filler']);
  });

  it(`${N} 1: čela nezávislá na přihrádkách dostanou druh všechna`, () => {
    const r = rig('nic', 'cela');
    r.click('cm-fn-nezavis');
    r.show('nic', 'pridat', 'cela');
    r.click('cm-fn-otevrena');
    expect(r.c().fronts).toBeDefined();
    expect(all(r.fronts(), 'none')).toBe(true);
  });

  it(`${N} 1: s vybraným bokem se nic nezmění a panel řekne, co vybrat`, () => {
    const r = rig('bok');
    const before = r.fronts();
    press({ s: r.s, c: r.c() }, 'dvPar', false);
    expect(r.fronts()).toEqual(before);
    expect(r.texts()).toEqual([PICK_FRONT]);
  });
});

describe(`${N} 2, 3, 7: přihrádky`, () => {
  it(`${N} 2: Sloučit s vybranou přihrádkou zruší hned celé její dělení`, () => {
    const r = rig('prihradka');
    r.click('cm-tab-nastavit');
    const n = r.spaces().length;
    r.click('cm-join');
    expect(r.spaces()).toHaveLength(n - 1);
    expect(insideToolOf(r.id)).toBeNull();
  });

  it(`${N} 2: dvojice vybraných přihrádek se sloučí naráz jedním krokem Zpět; bez výběru zůstane nástroj na přepážku`, () => {
    const r = rig('nic', 'vnitrek');
    r.empty();
    r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [], dir: 'cols', count: 2 });
    for (const i of [0, 1])
      r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [i], dir: 'rows', count: 3 });
    r.show('nic', 'pridat', 'vnitrek');
    r.click('cm-fn-sloucit');
    expect(insideToolOf(r.id)?.kind).toBe('join');
    r.click('cm-fn-sloucit');
    r.pickPaths([0, 0], [0, 1], [1, 1], [1, 2]);
    r.show('nic', 'nastavit');
    r.pickPaths([0, 0], [0, 1], [1, 1], [1, 2]);
    r.click('cm-tab-nastavit');
    r.click('cm-join');
    expect(r.spaces()).toHaveLength(4);
    r.s.undo();
    expect(r.spaces()).toHaveLength(6);
  });

  it(`${N} 3: počet přihrádek vedle sebe jde klikem nahoru i přes − dolů a různý obsah nezmizí`, () => {
    const r = rig('nic', 'vnitrek');
    r.empty();
    for (let i = 0; i < 3; i++) r.click('cm-fn-pricka');
    expect(new Set(r.widths()).size).toBe(1);
    expect(r.spaces()).toHaveLength(4);
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [0], front: 'drawers', drawers: 3 });
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [1], front: 'none', shelves: 4 });
    r.draw();
    r.click('cm-fn-pricka');
    expect(r.spaces()).toHaveLength(5);
    expect(r.spaces()[0]?.panel.front).toBe('drawers');
    expect(r.spaces()[1]?.panel.shelves).toBe(4);
    for (let i = 0; i < 3; i++) r.click('cm-less-pricka');
    expect(r.spaces()).toHaveLength(2);
    expect(r.spaces()[0]?.panel.front).toBe('drawers');
    expect(r.spaces()[1]?.panel.shelves).toBe(4);
  });

  it(`${N} 7: Srovnat na stejné platí pro všechna vybraná dělení jedním krokem Zpět`, () => {
    const r = rig();
    r.empty();
    r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [], dir: 'cols', count: 2 });
    for (const i of [0, 1]) {
      r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [i], dir: 'rows', count: 2 });
      r.s.run('cabinet.setSpaceSize', { cabinetId: r.id, path: [i, 0], size: 300 });
    }
    r.show('nic', 'nastavit');
    r.pickPaths([0, 0], [1, 0]);
    r.click('cm-tab-nastavit');
    const heights = () => r.spaces().map((x) => Math.round(x.rect.z1 - x.rect.z0));
    expect(new Set(heights()).size).toBe(2);
    r.click('cm-equal');
    expect(new Set(heights()).size).toBe(1);
    r.s.undo();
    expect(new Set(heights()).size).toBe(2);
  });
});

describe(`${N} 4: lišty`, () => {
  /** Další skříň vpravo ve vzdálenosti `gap`. */
  const beside = (r: ReturnType<typeof rig>, gap: number) => {
    const c = r.c();
    const point = { x: 2400 + gap, y: 0 };
    const res = r.s.run('cabinet.create', {
      ...{ storeyId: c.storeyId, point, width: 800, height: 2200, depth: 600 },
    });
    expect(res.ok).toBe(true);
    r.draw();
  };
  it(`${N} 4: lišta vpravo má šířku mezery k sousední skříni a hláška ji řekne; druhý klik ji odebere`, () => {
    const r = rig('nic', 'listy');
    beside(r, 120);
    r.click('cm-fn-listaP');
    expect(r.c().corpus?.fillers).toEqual({ right: 120 });
    expect(r.texts().at(-1)).toContain('vpravo: 120 mm');
    r.click('cm-fn-listaP');
    expect(r.c().corpus?.fillers?.right ?? 0).toBe(0);
  });

  it(`${N} 4: bez souseda do ${MAX_FILLER} mm je 50 mm, u souseda bez mezery se lišta nevloží`, () => {
    const r = rig('nic', 'listy');
    r.click('cm-fn-listaL');
    expect(r.c().corpus?.fillers?.left).toBe(50);
    expect(r.texts().at(-1)).toContain('50 mm');
    const q = rig('nic', 'listy');
    beside(q, 0);
    q.click('cm-fn-listaP');
    expect(q.c().corpus?.fillers?.right ?? 0).toBe(0);
    expect(q.texts().at(-1)).toContain('bez mezery');
  });

  it(`${N} 4: horní lišta dosáhne ke stropu`, () => {
    const r = rig('nic', 'listy');
    const ceiling = r.s.model.storeys[r.c().storeyId]?.height ?? 0;
    const top = (height: number) => {
      r.s.run('cabinet.setCorpus', { cabinetId: r.id, height });
      r.draw();
      r.click('cm-fn-listaN');
      return r.c().corpus?.fillers?.top ?? 0;
    };
    expect(top(ceiling + 50)).toBe(0);
    expect(top(ceiling)).toBe(0);
    expect(top(ceiling - 80)).toBe(80);
  });
});

describe(`${N} 5, 6: vybraný dílec`, () => {
  it.each(['pridat', 'nastavit'] as const)(`${N} 5: vzorek dekoru je na záložce %s hned vidět`, (tab) => {
    const r = rig('pricka', null, tab);
    const decor = () => r.c().boards.find((b) => b.gen === 'bar:r:2')?.materialId;
    const before = decor();
    r.click('tb-paint-ltd-walnut');
    expect(decor()).toBeDefined();
    expect(decor()).not.toBe(before);
    expect(menuOf(r.c()).tab).toBe(tab);
  });

  it(`${N} 5: tyč a celý kus paletu nemají`, () => {
    expect(rig('tyc').ids()).not.toContain('tb-palette');
    expect(rig('nic').ids()).not.toContain('tb-palette');
  });

  const inside = (c: Cabinet, b: { x: number; thickness: number }) =>
    b.x >= 0 && b.x <= (c.corpus?.width ?? 0);
  it.each([
    ['hacky', 'hook'],
    ['vesLista', 'hangerRail'],
  ])(`${N} 6: %s jde na vybraný bok hned; druhá řada se s první nekryje`, (fn, kind) => {
    const r = rig('bok');
    const side = r.c().boards.find((b) => b.orientation === 'side' && !b.gen?.startsWith('bar')) as Board;
    const own = () => (r.c().fittings ?? []).filter((f) => f.kind === kind);
    r.click(`cm-fn-${fn}`);
    expect(placeToolOf(r.id)).toBeNull();
    expect(own()).toHaveLength(1);
    expect(own()[0]?.host).toBe(side.id);
    expect(menuOf(r.c()).tab).toBe('nastavit');
    pickBoard(r.s, r.id, side.id);
    r.draw();
    r.click(`cm-fn-${fn}`);
    const [a, b] = own().map((f) => f.z ?? 0);
    expect(Math.abs((a ?? 0) - (b ?? 0))).toBeGreaterThan(100);
  });

  it.each([
    ['zrcadlo', 'mirror'],
    ['policka', 'shelfFixed'],
  ])(`${N} 6: %s jde na vybraný bok hned a drží v jeho výšce`, (fn, role) => {
    const r = rig('bok');
    const n = r.c().boards.length;
    r.click(`cm-fn-${fn}`);
    expect(r.c().boards).toHaveLength(n + 1);
    const b = r.c().boards.at(-1) as Board;
    expect(b.role).toBe(role);
    expect(inside(r.c(), b)).toBe(true);
    expect(b.z).toBeGreaterThan(0);
    expect(b.z + (role === 'mirror' ? b.width : b.thickness)).toBeLessThanOrEqual(2200);
  });

  it(`${N} 6: další polička na téže desce přijde níž, druhé zrcadlo na obsazené místo jde do ruky`, () => {
    const r = rig('bok');
    const side = r.c().boards.find((b) => b.orientation === 'side' && !b.gen?.startsWith('bar')) as Board;
    const again = (fn: string) => {
      pickBoard(r.s, r.id, side.id);
      r.draw();
      r.click(`cm-fn-${fn}`);
    };
    again('policka');
    again('policka');
    const z = r.c().boards.flatMap((b) => (b.name === 'polička' ? [b.z] : []));
    expect(z).toHaveLength(2);
    expect((z[0] ?? 0) - (z[1] ?? 0)).toBe(300);
    const q = rig('bok');
    q.click('cm-fn-zrcadlo');
    pickBoard(q.s, q.id, side.id);
    q.draw();
    q.click('cm-fn-zrcadlo');
    expect(q.c().boards.filter((b) => b.role === 'mirror')).toHaveLength(1);
    expect(placeToolOf(q.id)?.tile).toBe('zrcadlo');
    q.click('cm-fn-zrcadlo');
    expect(placeToolOf(q.id)).toBeNull();
  });

  it(`${N} 6: Umístit myší u vybraného boku a klik bez výběru dají háčky do ruky`, () => {
    const r = rig('bok');
    r.click('cm-place-hacky');
    expect(placeToolOf(r.id)?.tile).toBe('hacky');
    expect(r.c().fittings ?? []).toHaveLength(0);
    const q = rig('nic', 'kovani');
    expect(q.ids()).not.toContain('cm-place-hacky');
    q.click('cm-fn-hacky');
    expect(placeToolOf(q.id)?.tile).toBe('hacky');
  });
});

describe(`${N} 8, 9: rychlá lišta a nabídka přihrádky`, () => {
  const bars = (c: Cabinet, r: ReturnType<typeof rig>) =>
    frontFields(c).flatMap((f) => (f.cell.handle ? [handleInfo(r.s.model, f.cell.handle)?.size] : []));

  it(`${N} 8: Zamknout je u vybraného dílce na obou záložkách, druhý klik odemkne`, () => {
    const r = rig('pricka');
    const locked = () => !!r.c().boards.find((b) => b.gen === 'bar:r:2')?.locked;
    r.click('cm-quick-lock');
    expect(locked()).toBe(true);
    r.click('cm-quick-lock');
    expect(locked()).toBe(false);
    expect(rig('nic').ids()).not.toContain('cm-quick-lock');
  });

  it(`${N} 8: další klik na Madlo vezme další rozteč z řady a za poslední první; Ctrl úchytku ubere`, () => {
    const r = rig('nic');
    const seen: (number | undefined)[] = [];
    r.click('cm-quick-bar');
    for (let i = 0; i < 7; i++) {
      r.click('cm-quick-bar');
      const sizes = bars(r.c(), r);
      expect(new Set(sizes).size).toBe(1);
      seen.push(sizes[0]);
    }
    expect(new Set(seen).size).toBe(6);
    expect(seen.slice(0, 6).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([96, 128, 160, 192, 256, 320]);
    r.click('cm-quick-bar', CTRL);
    expect(bars(r.c(), r)).toEqual([]);
    r.show('nic', 'pridat', 'uchytky');
    r.click('cm-fn-uch_madlo');
    const first = bars(r.c(), r)[0];
    r.click('cm-fn-uch_madlo');
    expect(bars(r.c(), r)[0]).not.toBe(first);
  });

  it(`${N} 8: vybraná otevřená přihrádka Madlo nenabídne, aby se nezměnila ostatní čela`, () => {
    const r = rig('prihradka');
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [1, 1], front: 'none' });
    r.draw();
    expect(r.ids()).not.toContain('cm-quick-bar');
    expect(rig('zasuvky').ids()).toContain('cm-quick-bar');
  });

  it(`${N} 8: Obnovit kóty se ukáže, jakmile je nějaká automatická kóta smazaná`, () => {
    const r = rig('nic');
    expect(r.ids()).not.toContain('cm-quick-dims');
    const [key] = autoDimKeys(r.s.model, r.c());
    r.s.run('cabinet.hideAutoDims', { cabinetId: r.id, keys: [key] });
    r.draw();
    r.click('cm-quick-dims');
    expect(r.c().hiddenDims).toBeUndefined();
    expect(r.ids()).not.toContain('cm-quick-dims');
  });

  it(`${N} 9: vybraná přihrádka nabídne druhy čel rovnou`, () => {
    const r = rig('prihradka');
    for (const fn of ['dvL', 'dvP', 'dvPar', 'zasuvky', 'vypln', 'otevrena'])
      expect(r.ids()).toContain(`cm-fn-${fn}`);
    const other = r
      .spaces()
      .filter((x) => x.path.join() !== '1,1')
      .map((x) => x.panel.front);
    r.click('cm-fn-dvP');
    expect(r.spaces().find((x) => x.path.join() === '1,1')?.panel).toMatchObject({
      front: 'door',
      hinge: 'right',
    });
    expect(
      r
        .spaces()
        .filter((x) => x.path.join() !== '1,1')
        .map((x) => x.panel.front),
    ).toEqual(other);
  });

  it(`${N} 9: Změnit slovy jde i s vybranou věcí`, () => {
    const r = rig('police');
    r.click('cm-quick-words');
    expect(r.ids()).toContain('cp-ask');
    r.click('cm-quick-words');
    expect(r.ids()).not.toContain('cp-ask');
  });
});
