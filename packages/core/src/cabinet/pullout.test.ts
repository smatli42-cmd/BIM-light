// Výsuvná police přímo v přihrádce (mezera z testu pult recepce, STAV-nabytek-atyp Rozhodl Code): bez pevné
// police, zúžená o výsuvy, hloubka po 50; výpis kování má výsuvy polic zvlášť od výsuvů zásuvek.
import { expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings } from './handles.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / mezery recepce 3';

function setup() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 900, height: 725, depth: 560, shelves: 0, doors: 1 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c };
}

it(`${P}: dvě výsuvné police v přihrádce s dvířky – bez pevné police, zúžené o 2 × 13, hloubka po 50`, () => {
  const { f, id, c } = setup();
  f.run('cabinet.setSpace', { cabinetId: id, path: [], pullOuts: 2, shelves: 1 });
  const pulls = c().boards.filter((b) => b.gen?.startsWith('pullout:'));
  const shelf = c().boards.find((b) => b.gen?.startsWith('shelf:'))!;
  expect(pulls).toHaveLength(2);
  expect(c().boards.some((b) => b.role === 'shelfFixed')).toBe(false);
  expect(pulls[0]!.length).toBe(shelf.length - 26);
  expect(pulls[0]!.width % 50).toBe(0);
  expect(pulls[0]!.z).toBeLessThan(shelf.z);
  const runners = cabinetFittings(c(), f.model).filter((r) => r.kind === 'runner');
  expect(runners).toEqual([
    expect.objectContaining({ name: `Výsuv police ${pulls[0]!.width} mm (pár)`, count: 2 }),
  ]);
});

it(`${P}: pullOuts 0 výsuvné police odebere; jeden krok příkazu`, () => {
  const { f, id, c } = setup();
  f.run('cabinet.setSpace', { cabinetId: id, path: [], pullOuts: 1 });
  f.run('cabinet.setSpace', { cabinetId: id, path: [], pullOuts: 0 });
  expect(c().boards.some((b) => b.gen?.startsWith('pullout:'))).toBe(false);
});

it(`${P}: výsuvná police v mělké skříni se nevejde – příkaz selže nahlas, žádná police „-1“`, () => {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 600, height: 720, depth: 250, shelves: 1, doors: 0 },
  });
  expect(() => f.run('cabinet.setSpace', { cabinetId: id, path: [], pullOuts: 1 })).toThrow(/výsuvná police/);
  const c = f.model.cabinets?.[id as string] as Cabinet;
  expect(c.boards.every((b) => !b.gen?.includes(':-'))).toBe(true);
});
