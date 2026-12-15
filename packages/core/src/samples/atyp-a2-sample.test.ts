// Scéna atyp-a2 (navrh-atyp-nabytek-2 kap. 5 A2): šatna se dvěma pevnými a výsuvnou tyčí, kóta k ose tyčí,
// skříň s nezávislými čely – tři dvířka přes příčku s hláškou a zásuvky přes dvě přihrádky.
import { expect, it } from 'vitest';
import { dimSegments } from '../cabinet/dim-anchors.ts';
import { frontProblems } from '../cabinet/front-checks.ts';
import { cabinetRails } from '../cabinet/rails.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 A2 / ukázka atyp-a2: tyče 1 000 / 2 000 a výsuvná, kóta k osám, nezávislá čela', () => {
  const m = buildSample(findSample('atyp-a2')!, sequentialIds());
  const [a21, a22] = Object.values(m.cabinets ?? {}).sort((a, b) => a.mark.localeCompare(b.mark));
  expect(cabinetRails(a21!).map((r) => [r.kind, r.z])).toEqual([
    ['fixed', 1000],
    ['fixed', 2000],
    ['pullout', 2193],
  ]);
  expect(dimSegments(a21!, a21!.dims![0]!)!.map((s) => s.value)).toEqual([1000, 1000]);
  expect(a22!.boards.filter((b) => b.role === 'door')).toHaveLength(3);
  expect(a22!.boards.filter((b) => b.role === 'drawerFront')).toHaveLength(3);
  const notes = frontProblems(a22!);
  expect(notes.some((x) => x.includes('pant na příčce chybí'))).toBe(true);
  expect(notes.some((x) => x.includes('zásuvky přes 2 přihrádky'))).toBe(true);
});

it('navrh-atyp-nabytek-2 A2 / ukázkový dům: šatní skříň A1 má dvě pevné tyče nad sebou', () => {
  const m = buildSample(findSample('dum')!, sequentialIds());
  const a1 = Object.values(m.cabinets ?? {}).find((x) => x.mark === 'A1')!;
  const rails = cabinetRails(a1);
  expect(rails.filter((r) => r.kind === 'fixed')).toHaveLength(2);
  expect(rails[0]!.z - rails[1]!.z).toBe(900);
}, 30000);
