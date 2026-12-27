// Připomínka uživatele 2026-12-27: „kde je u nabytku nastavyni typu pantu? nenasel jsem to“. Druh pantu je pod
// dvířky v Čelech, v Nastavit u přihrádky s čelem a najde ho hledání; to zná i názvy ze staré palety nástrojů.
import { laidSpaces } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickSpaces } from '../../session/cabinet-board.ts';
import { menuOf, setMenuQuery } from '../../session/cabinet-menu.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { searchFns, searchSettings } = await import('./search.ts');
const P = 'připomínka uživatele 2026-12-27 / typ pantu';

function rig() {
  const r = menuRig(MenuPanel);
  const cells = () => laidSpaces(r.c()).spaces.map((x) => x.panel);
  const set = (path: number[], p: object) =>
    r.s.run('cabinet.setSpace', { cabinetId: r.id, path, ...p }).ok || expect.fail('setSpace');
  r.s.run('cabinet.mergeSpace', { cabinetId: r.id, path: [] });
  r.s.run('cabinet.setSpace', { cabinetId: r.id, path: [], front: 'none', shelves: 0, rail: false });
  r.s.run('cabinet.splitSpace', { cabinetId: r.id, path: [], dir: 'cols', count: 2 });
  set([0], { front: 'door', hinge: 'left' });
  r.draw();
  return { ...r, cells, set };
}

/** Názvy nástrojů staré palety (toolbar-tools.ts, palette-groups.ts před 0206daf8e) → kde jsou dnes. */
const OLD: [string, string][] = [
  ['rozdělit svisle', 'pricka'],
  ['rozdělit vodorovně', 'policeP'],
  ['nastavitelné police', 'policeN'],
  ['pevná police', 'policeP'],
  ['šatní tyč', 'tyc'],
  ['sloučit přihrádky', 'sloucit'],
  ['sloučit dělení', 'sloucit'],
  ['srovnat na stejné', 'srovnat'],
  ['pár dvířek', 'dvPar'],
  ['pant vlevo', 'dvL'],
  ['pant vpravo', 'dvP'],
  ['závěs vlevo', 'dvL'],
  ['rozdělit jen dvířka', 'jenDv'],
  ['zásuvky', 'zasuvky'],
  ['pevná výplň', 'vypln'],
  ['výplň čelo bez otevírání', 'vypln'],
  ['otevřená přihrádka', 'otevrena'],
  ['pant naložený', 'pantN'],
  ['pant polonaložený', 'pantP'],
  ['pant vložený', 'pantV'],
  ['úchytka', 'uch_madlo'],
  ['madlo', 'uch_madlo'],
  ['knoflík', 'uch_knoflik'],
  ['úchytková lišta', 'uch_lista'],
  ['tlačný otvírač', 'uch_tlacny'],
  ['bez úchytky', 'uch_bez'],
  ['otvor na ploše', 'vyrez'],
  ['otvor nebo výřez', 'vyrez'],
  ['přidat desku k ploše', 'deskaPl'],
  ['rozdělit dílec', 'rozdelit'],
  ['zdvojená deska', 'zdvojit'],
  ['dolištování', 'listyV'],
  ['kóta', 'set:vykres'],
  ['obnovit automatické kóty', 'set:vykres'],
  ['zámek úpravy', 'set:zamky'],
  ['obnovit smazané dílce', 'set:zamky'],
];

describe(P, () => {
  it.each(OLD)(`${P} 2: hledání zná starý název „%s“ → %s`, (query, id) => {
    const r = rig();
    const found = [
      ...searchFns(r.s, r.c(), query).map((f) => f.id as string),
      ...searchSettings(query).map((x) => `set:${x}`),
    ];
    expect(found).toContain(id);
  });

  it.each(['pant', 'závěs', 'zaves'])(`${P} 2: „%s“ najde všechny tři druhy i strany`, (query) => {
    const r = rig();
    const found = searchFns(r.s, r.c(), query).map((f) => f.id);
    expect(found).toEqual(expect.arrayContaining(['pantN', 'pantP', 'pantV', 'dvL', 'dvP']));
  });

  it(`${P} 2: nález v Nastavit otevře jeho stránku`, () => {
    const r = rig();
    r.show('nic', 'pridat');
    setMenuQuery(r.s, r.c(), 'zámek');
    r.draw();
    r.click('cm-found-zamky');
    expect(r.ids()).not.toContain('cm-found-zamky');
    expect(menuOf(r.c())).toMatchObject({ tab: 'nastavit', page: 'zamky' });
  });

  it(`${P} 3: Nastavit u přihrádky s dvířky má druh a stranu pantu, styl a úchytku; mění jen ji`, () => {
    const r = rig();
    r.set([1], { front: 'door', hinge: 'right' });
    pickSpaces(r.s, r.id, [[0]]);
    r.draw();
    r.click('cm-tab-nastavit');
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-clear-w', 'cm-group-vzhled', 'cm-group-uchytky']));
    r.click('cm-fn-pantV');
    expect(r.cells().map((q) => q.overlay ?? 'full')).toEqual(['inset', 'full']);
    r.click('cm-space-hinge-right');
    expect(r.cells().map((q) => q.hinge)).toEqual(['right', 'right']);
    r.s.undo();
    r.s.undo();
    expect(r.cells().map((q) => q.overlay ?? 'full')).toEqual(['full', 'full']);
  });

  it(`${P} 3: otevřená přihrádka pant v Nastavit nemá, zásuvky mají druh bez strany`, () => {
    const r = rig();
    pickSpaces(r.s, r.id, [[1]]);
    r.draw();
    r.click('cm-tab-nastavit');
    expect(r.ids()).not.toContain('cm-fn-pantV');
    r.set([1], { front: 'drawers' });
    r.draw();
    expect(r.ids()).toContain('cm-fn-pantV');
    expect(r.ids()).not.toContain('cm-space-hinge-left');
  });

  it(`${P} 4: druh pantu je v Čelech hned pod dvířky, bez výběru platí pro celou skříň; bez dvířek řekne proč ne`, () => {
    const r = rig();
    r.set([1], { front: 'doors' });
    r.show('nic', 'pridat', 'cela');
    const ids = r.ids();
    expect(ids.indexOf('cm-fn-pantN')).toBeGreaterThan(ids.indexOf('cm-fn-dvPar'));
    expect(ids.indexOf('cm-fn-pantN')).toBeLessThan(ids.indexOf('cm-fn-zasuvky'));
    r.click('cm-fn-pantP');
    expect(r.cells().map((q) => q.overlay)).toEqual(['half', 'half']);
    r.set([0], { front: 'none' });
    r.set([1], { front: 'none' });
    r.draw();
    const was = r.c();
    r.click('cm-fn-pantV');
    expect(r.c()).toBe(was);
    expect(r.s.toasts.at(-1)?.text).toContain('Pant mají dvířka');
  });
});
