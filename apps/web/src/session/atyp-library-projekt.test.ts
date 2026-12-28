// Moje atypy a předlohy podhledů: prohlížeč a projekt dohromady, zápis na obě místa, nic potichu nezmizí.
import { atypEntryObject, AtypLibraryStore, MemoryPlatform, type Id, type Model } from '@bim-light/core';
import { beforeEach, describe, expect, it } from 'vitest';
import * as lib from './atyp-library.ts';
import { linkCopies } from './atyp-link.ts';
import { Session } from './session.ts';

const P = 'pokyn uživatele 2026-12-28 / Moje atypy v projektu i prohlížeči';

const emptyBrowser = () =>
  lib.useAtypLibraryStore(new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-28T10:00:00Z'))));

function cabinet(s: Session, width = 600): Id {
  const storeyId = Object.keys(s.model.storeys)[0];
  const at = { storeyId, point: { x: 0, y: 0 }, height: 870, depth: 600 };
  const r = s.run('cabinet.create', { ...at, width });
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] as Id;
}

const must = <T>(x: T | null | undefined): T => {
  if (x === null || x === undefined) throw new Error('chybí');
  return x;
};
const names = (s: Session) => [...lib.atypLibraryOf(s).entries.values()].map((e) => [e.name, e.version]);
const inBrowser = () => [...lib.atypLibraryState().entries.values()].map((e) => [e.name, e.version]);
const inProject = (m: Model) => Object.values(m.atypLibrary).map((e) => [e.name, e.version]);

describe(P, () => {
  beforeEach(async () => {
    emptyBrowser();
    await lib.refreshAtypLibrary();
  });

  it(`${P}: nová položka je na obou místech a v seznamu jednou; druhá verze taky`, async () => {
    const s = new Session();
    const id = cabinet(s);
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    expect([names(s), inBrowser(), inProject(s.model)]).toEqual(Array(3).fill([['Skříňka', 1]]));
    s.run('cabinet.setCorpus', { cabinetId: id, depth: 560 });
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    expect([names(s), inBrowser(), inProject(s.model)]).toEqual(Array(3).fill([['Skříňka', 2]]));
  });

  it(`${P}: druhý počítač – prázdný prohlížeč položku z otevřeného souboru ukáže a vloží`, async () => {
    const s = new Session();
    await lib.saveToAtypLibrary(s, cabinet(s), { name: 'Skříňka' });
    emptyBrowser();
    await lib.refreshAtypLibrary();
    const other = new Session(s.model);
    expect([names(other), inBrowser()]).toEqual([[['Skříňka', 1]], []]);
    const key = must([...lib.atypLibraryOf(other).entries.keys()][0]);
    const storeyId = Object.keys(other.model.storeys)[0];
    const entry = lib.entryParam(other, key);
    expect(other.run('atypLibrary.place', { entry, storeyId, point: { x: 3000, y: 0 } }).ok).toBe(true);
  });

  it(`${P}: co je jen v prohlížeči, tam zůstane; do projektu ho přidá až tlačítko, Zpět ho odebere jen z projektu`, async () => {
    const first = new Session();
    await lib.saveToAtypLibrary(first, cabinet(first), { name: 'Skříňka' });
    const s = new Session();
    expect([names(s), inProject(s.model)]).toEqual([[['Skříňka', 1]], []]);
    expect(lib.browserOnlyAtyps(s)).toHaveLength(1);
    expect(lib.addBrowserAtyps(s)).toBe(1);
    expect([inProject(s.model), names(s), lib.browserOnlyAtyps(s)]).toEqual([
      [['Skříňka', 1]],
      [['Skříňka', 1]],
      [],
    ]);
    s.undo();
    expect([inProject(s.model), inBrowser()]).toEqual([[], [['Skříňka', 1]]]);
  });

  it(`${P}: totéž id s jiným obsahem zůstane na obou místech, uložení jedné druhou nepřepíše`, async () => {
    const s = new Session();
    const id = cabinet(s);
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    const old = s.model;
    s.run('cabinet.setCorpus', { cabinetId: id, depth: 560 });
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    // Starší soubor má verzi 1, prohlížeč verzi 2.
    const t = new Session(old);
    expect(names(t).sort()).toEqual([
      ['Skříňka', 1],
      ['Skříňka', 2],
    ]);
    await lib.manageAtyp(t, { op: 'rename', id: must(lib.atypLibraryOf(t).list[0]).key, name: 'Nová' });
    expect([inBrowser(), inProject(t.model)]).toEqual([[['Nová', 2]], [['Skříňka', 1]]]);
  });

  it(`${P}: nová verze po Zpět nebo ze staršího souboru se do projektu dostane a stará podoba zůstane vedle`, async () => {
    const s = new Session();
    const id = cabinet(s);
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    s.run('cabinet.setCorpus', { cabinetId: id, depth: 560 });
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    s.undo();
    s.run('cabinet.setCorpus', { cabinetId: id, depth: 500 });
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    expect(inBrowser()).toEqual([['Skříňka', 3]]);
    expect(inProject(s.model)).toEqual([
      ['Skříňka', 3],
      ['Skříňka (2)', 1],
    ]);
    expect(names(s)).toHaveLength(2);
    expect(lib.browserOnlyAtyps(s)).toEqual([]);
  });

  it(`${P}: dvě podoby téže verze (každá z jiného počítače) uložení nové verze obě zachová`, async () => {
    const s = new Session();
    const id = cabinet(s);
    const e = must(await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' }));
    const t = new Session();
    const other = cabinet(t, 800);
    t.run('atypLibrary.save', { id: other, itemId: e.id, name: 'Skříňka', version: 1 });
    expect(names(t)).toHaveLength(2);
    t.run('cabinet.setCorpus', { cabinetId: other, depth: 500 });
    await lib.saveToAtypLibrary(t, other, { name: 'Skříňka', replaceId: e.id });
    const both = [
      ['Skříňka', 2],
      ['Skříňka (2)', 1],
    ].sort();
    expect([inBrowser().sort(), inProject(t.model).sort()]).toEqual([both, both]);
  });

  it(`${P}: Přidat do projektu u téhož id s jiným obsahem nechá obě a podruhé už nic nepřidá`, async () => {
    const s = new Session();
    const id = cabinet(s);
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    const old = s.model;
    s.run('cabinet.setCorpus', { cabinetId: id, depth: 560 });
    await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' });
    const t = new Session(old);
    expect([lib.addBrowserAtyps(t), lib.addBrowserAtyps(t)]).toEqual([1, 0]);
    expect(inProject(t.model)).toEqual([
      ['Skříňka', 1],
      ['Skříňka (2)', 2],
    ]);
    expect(names(t)).toHaveLength(2);
  });

  it(`${P}: přejmenování a smazání jde na obě místa, duplikát taky`, async () => {
    const s = new Session();
    await lib.saveToAtypLibrary(s, cabinet(s), { name: 'Skříňka' });
    const id = must([...lib.atypLibraryOf(s).entries.keys()][0]);
    await lib.manageAtyp(s, { op: 'rename', id, name: 'Dřez' });
    expect([inBrowser(), inProject(s.model)]).toEqual([[['Dřez', 1]], [['Dřez', 1]]]);
    await lib.manageAtyp(s, { op: 'duplicate', id });
    expect([names(s).length, inBrowser().length, inProject(s.model).length]).toEqual([2, 2, 2]);
    await lib.manageAtyp(s, { op: 'delete', id });
    expect([names(s).length, inBrowser().length, inProject(s.model).length]).toEqual([1, 1, 1]);
  });

  it(`${P}: tatáž položka pod jiným id v projektu – kopie z obou se počítají dohromady`, async () => {
    const s = new Session();
    const id = cabinet(s);
    const e = must(await lib.saveToAtypLibrary(s, id, { name: 'Skříňka' }));
    const t = new Session();
    const own = { ...e, id: 'jine-id' };
    t.run('atypLibrary.add', { library: [atypEntryObject(own)] });
    expect(names(t)).toHaveLength(1);
    const storeyId = Object.keys(t.model.storeys)[0];
    const at = (x: number) => ({ storeyId, point: { x, y: 0 } });
    t.run('atypLibrary.place', { itemId: 'jine-id', ...at(0) });
    t.run('atypLibrary.place', { entry: lib.entryParam(t, e.id), ...at(3000) });
    expect(linkCopies(t, e.id)).toHaveLength(2);
  });

  it(`${P}: vlastní kategorie je na obou místech, neprázdnou smazat nejde`, async () => {
    const s = new Session();
    await lib.manageAtyp(s, { op: 'createCategory', name: 'Koupelny' });
    const own = () => Object.values(s.model.atypCategories).map((c) => c.name);
    expect([lib.atypLibraryState().categories.includes('Koupelny'), own()]).toEqual([true, ['Koupelny']]);
    await lib.saveToAtypLibrary(s, cabinet(s), { name: 'Skříňka', category: 'Koupelny' });
    expect((await lib.manageAtyp(s, { op: 'deleteCategory', name: 'Koupelny' })).ok).toBe(false);
    expect(own()).toEqual(['Koupelny']);
  });
});
