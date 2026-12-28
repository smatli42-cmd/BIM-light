// Moje atypy z prohlížeče a z projektu v jednom seznamu: stejná položka jednou, jiný obsah obě.
import { describe, expect, it } from 'vitest';
import type { AtypEntry } from './types.ts';
import { atypRow, libraryRows } from './union.ts';

const P = 'pokyn uživatele 2026-12-28 / knihovna projektu a prohlížeče';

const entry = (id: string, name: string, version = 1, width = 600): AtypEntry =>
  ({
    ...{ id, name, kind: 'cabinet', category: 'Skříně', version, savedAt: '2026-12-28T10:00:00.000Z' },
    package: { model: { cabinets: { k: { id: 'k', width } }, display: { hatches: {} } } },
  }) as unknown as AtypEntry;

const short = (browser: AtypEntry[], project: AtypEntry[]) =>
  libraryRows(browser, project).map((r) => [r.key, r.browserId ?? '-', r.projectId ?? '-']);

describe(P, () => {
  it(`${P}: totéž id se stejným obsahem je jeden řádek`, () => {
    expect(short([entry('a', 'Skříňka')], [entry('a', 'Skříňka')])).toEqual([['a', 'a', 'a']]);
  });

  it(`${P}: stejný název a obsah pod jiným id je jeden řádek a odkaz kopie ho najde podle obou id`, () => {
    const rows = libraryRows([entry('a', 'Skříňka')], [entry('b', 'Skříňka')]);
    expect(rows.map((r) => [r.key, r.browserId, r.projectId])).toEqual([['a', 'a', 'b']]);
    expect(atypRow(rows, 'b')).toBe(atypRow(rows, 'a'));
  });

  it(`${P}: stejný název s jiným obsahem zůstane dvakrát`, () => {
    expect(short([entry('a', 'Skříňka')], [entry('b', 'Skříňka', 1, 800)])).toEqual([
      ['a', 'a', '-'],
      ['b', '-', 'b'],
    ]);
  });

  it(`${P}: číslovaná kopie názvu se stejným obsahem je tatáž položka, přednost má přesný název`, () => {
    expect(short([entry('a', 'Skříňka')], [entry('b', 'Skříňka (2)')])).toEqual([['a', 'a', 'b']]);
    const two = [entry('b', 'Skříňka (2)'), entry('c', 'Skříňka')];
    expect(short([entry('a', 'Skříňka')], two)).toEqual([
      ['a', 'a', 'c'],
      ['b', '-', 'b'],
    ]);
  });

  it(`${P}: stejný obsah s vyšší verzí a novým názvem v projektu ukáže řádek podle projektu`, () => {
    const [row] = libraryRows([entry('a', 'Skříňka', 1)], [entry('a', 'Dřez', 3)]);
    expect([row?.key, row?.entry.name, row?.entry.version]).toEqual(['a', 'Dřez', 3]);
  });

  it(`${P}: totéž id s jiným obsahem zůstane dvakrát a na odkaz kopie slyší novější verze`, () => {
    expect(short([entry('a', 'Skříňka', 1)], [entry('a', 'Skříňka', 3, 800)])).toEqual([
      ['a@prohlizec', 'a', '-'],
      ['a', '-', 'a'],
    ]);
    expect(short([entry('a', 'Skříňka', 4)], [entry('a', 'Skříňka', 3, 800)])).toEqual([
      ['a', 'a', '-'],
      ['a@projekt', '-', 'a'],
    ]);
  });
});
