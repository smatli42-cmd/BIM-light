// Levý panel nábytku (docs/maketa-menu-nabytku.md 1, etapa 1): katalog, zúžení podle výběru, hledání, nástroje a Nastavit.
import { describe, expect, it } from 'vitest';
import { laidSpaces, type Cabinet } from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { insideToolOf } from '../../session/cabinet-inside-tool.ts';
import { closeMenuPage, menuOf, setMenuQuery } from '../../session/cabinet-menu.ts';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { leavesOf } from '../cabinet-panel/summary.ts';
import { CATALOG, GROUPS, OFFERS, SETTINGS, SHORTCUTS } from './catalog.ts';
import { FN, type FnId, type FnText } from './fn-texts.ts';
import { hasPic } from './pics/index.ts';
import { PICK_PICS } from './selection.ts';
import { TARGETS } from './targets.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const T = 'maketa-menu-nabytku';

describe(`${T} 1.1 katalog`, () => {
  it(`${T} 1.1: skříň má třináct skupin (s Grafikou, A6) a každý obrázek katalogu existuje`, () => {
    expect(CATALOG.skrin.length).toBe(13);
    const fns = Object.keys(FN).map((id) => (FN[id as FnId] as FnText).pic ?? id);
    const own = ['rozmery', 'vypis', 'obnovit', 've3d', 'kotaZam', 'kotaObn', 'posuvne', 'listaK', 'ulozit'];
    const whole = ['d_stul', 'd_satni', 'd_komoda', 'd_dvirka', 'd_regal', 'd_atyp'];
    const all = [
      ...fns,
      ...Object.values(GROUPS).map((g) => g.pic),
      ...Object.values(SETTINGS).map(([, pic]) => pic),
      ...Object.values(PICK_PICS),
      ...own,
      ...whole,
    ];
    expect(all.filter((p) => !hasPic(p))).toEqual([]);
  });

  it(`${T} 1.7: zkratky úzké palety mají cíl`, () => {
    const missing = [...SHORTCUTS.skrin, ...SHORTCUTS.stul].filter((id) => !TARGETS[id]);
    expect(missing).toEqual([]);
  });

  it(`${T} 1.2: každý druh výběru má nabídku a její skupiny jsou v katalogu`, () => {
    for (const [kind, o] of Object.entries(OFFERS)) {
      expect(o.title, kind).not.toBe('');
      for (const g of o.groups) expect([...CATALOG.skrin, ...CATALOG.stul], kind).toContain(g);
    }
  });
});

describe(`${T} 1.2 výběr zúží nabídku`, () => {
  it(`${T} 1.1: editory dvou skříní vedle sebe mají každý svůj stav panelu`, () => {
    const r = menuRig(MenuPanel);
    r.show('nic', 'nastavit');
    const storeyId = Object.keys(r.s.model.storeys)[0];
    const made = r.s.run('cabinet.create', {
      storeyId,
      point: { x: 5000, y: 0 },
      width: 800,
      height: 900,
      depth: 600,
    });
    const other = r.s.model.cabinets[made.ok ? (made.created[0] as string) : ''] as Cabinet;
    expect(menuOf(other).tab).toBe('pridat');
    expect(menuOf(r.c()).tab).toBe('nastavit');
  });

  it(`${T} 1.2: příčka nabídne desku vlevo, vpravo a na obě strany; Všechno, co jde přidat výběr zruší`, () => {
    const r = menuRig(MenuPanel);
    r.show('pricka', 'pridat');
    expect(r.ids().filter((x) => x.startsWith('cm-fn-'))[0]).toBe('cm-fn-policeL');
    expect(r.ids()).not.toContain('cm-fn-pricka');
    r.click('cm-all');
    expect(pickedBoardsOf(r.id)).toEqual([]);
    expect(r.ids()).toContain('cm-group-vnitrek');
  });

  it(`${T} 1.2: čelo, tyč a čalounění otevřou rovnou Nastavit`, () => {
    const r = menuRig(MenuPanel);
    for (const what of ['celo', 'tyc'] as const) {
      r.pick(what);
      expect(menuOf(r.c()).tab, what).toBe('nastavit');
    }
    r.show('bok', 'pridat', 'calouneni');
    r.click('cm-fn-ca_svisle');
    expect(r.c().fittings?.length).toBe(1);
    expect(menuOf(r.c())).toMatchObject({ tab: 'nastavit', page: null });
  });

  it(`${T} 1.2: stránka, která si sama vybrala přihrádku, ji se šipkou zpět zase pustí`, () => {
    const r = menuRig(MenuPanel);
    r.show('nic', 'pridat');
    r.click('cm-group-vestavby');
    expect(pickedSpacesOf(r.id)).toEqual([[0]]);
    r.click('cm-back');
    expect(pickedSpacesOf(r.id)).toEqual([]);
    expect(r.ids()).toContain('cm-group-vestavby');
    r.show('prihradka', 'pridat');
    r.click('cm-group-vestavby');
    closeMenuPage(r.s, r.id);
    expect(pickedSpacesOf(r.id)).toEqual([[1, 1]]);
  });
});

describe(`${T} 1.4 hledání`, () => {
  const find = (q: string, kind?: 'stul') => {
    const r = menuRig(MenuPanel, kind);
    r.show('nic', 'pridat');
    setMenuQuery(r.s, r.c(), q);
    r.draw();
    return r.ids().filter((x) => x.startsWith('cm-fn-'));
  };
  it(`${T} 1.4: polštář, madlo, věšák i noha najdou funkci, i bez háčků`, () => {
    expect(find('polštář')).toContain('cm-fn-ca_hladke');
    expect(find('madlo')).toContain('cm-fn-uch_knoflik');
    expect(find('vesak')).toContain('cm-fn-tyc');
    expect(find('noha')).toContain('cm-fn-soklN');
    expect(find('noha', 'stul')).toContain('cm-fn-pod_legs');
    expect(find('xyz')).toEqual([]);
  });
});

describe(`${T} 1.3 nástroje a akce`, () => {
  it(`${T} 1.3: Umístit myší zapne nástroj, druhý klik ho vypne; jiný nástroj ho nahradí`, () => {
    const r = menuRig(MenuPanel);
    r.show('nic', 'pridat', 'vnitrek');
    r.click('cm-place-pricka');
    expect(insideToolOf(r.id)?.kind).toBe('divider');
    expect(r.ids()).toContain('cm-tool');
    r.click('cm-place-tyc2');
    expect(insideToolOf(r.id)?.kind).toBe('railPair');
    r.click('cm-place-tyc2');
    expect(insideToolOf(r.id)).toBeNull();
  });

  it(`${T} 1.3: Zásuvky u vybrané přihrádky změní jen ji, jedním krokem Zpět`, () => {
    const r = menuRig(MenuPanel);
    const fronts = (c: Cabinet) => leavesOf(c).map((l) => l.panel.front);
    const was = fronts(r.c());
    r.pick('prihradka');
    TARGETS.zasuvky?.run({ s: r.s, c: r.c() });
    expect(fronts(r.c())).toEqual(was.map((f, i) => (i === 2 ? 'drawers' : f)));
    r.s.undo();
    expect(fronts(r.c())).toEqual(was);
  });

  it(`${T} 1.3: světlá šířka v Nastavit posune příčku přesně na zadanou míru`, () => {
    const r = menuRig(MenuPanel);
    r.show('prihradka', 'nastavit');
    const input = byId(r.root, 'cm-clear-w');
    Object.assign(input, { value: '500' });
    fire(input, 'input');
    fire(input, 'blur');
    r.draw();
    const rect = laidSpaces(r.c()).spaces.find((x) => x.path.join() === '1,1')?.rect;
    expect(Math.round((rect?.x1 ?? 0) - (rect?.x0 ?? 0))).toBe(500);
  });
});
