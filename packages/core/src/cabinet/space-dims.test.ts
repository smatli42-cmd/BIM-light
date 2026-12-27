// Kóty vybrané přihrádky (průchod nábytkem 2026-12-27, světlost 7): číslo patří dílu dělení, zadaná světlost je pevná.
import { expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { spaceDims } from './space-dims.ts';

const P = 'průchod nábytkem 2026-12-27 / světlost přihrádky 7';

function scene() {
  const f = fixture();
  const [cabinetId] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 1836, height: 2200, depth: 600 },
  }) as [string];
  const c = () => f.model.cabinets[cabinetId]!;
  f.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols', count: 3 });
  f.run('cabinet.splitSpace', { cabinetId, path: [1], dir: 'rows', count: 2 });
  return { f, cabinetId, c };
}

it(`${P}: šířka patří sloupci, výška řadě uvnitř; nedělená výška je jen údaj`, () => {
  const { c } = scene();
  expect(spaceDims(c(), [1, 0]).map((d) => [d.dir, d.path])).toEqual([
    ['h', [1]],
    ['v', [1, 0]],
  ]);
  expect(spaceDims(c(), [0]).map((d) => d.path)).toEqual([[0], null]);
});

it(`${P}: přepsaná šířka drží, zbytek si rozdělí ostatní rovnoměrné`, () => {
  const { f, cabinetId, c } = scene();
  const total = [0, 2].reduce((n, i) => n + spaceDims(c(), [i])[0]!.value, spaceDims(c(), [1, 0])[0]!.value);
  f.run('cabinet.setSpaceSize', { cabinetId, path: spaceDims(c(), [1, 0])[0]!.path, size: 800 });
  const w = (p: number[]) => spaceDims(c(), p)[0]!.value;
  expect(w([1, 0])).toBe(800);
  expect(w([0])).toBe(w([2]));
  expect(Math.abs(w([0]) * 2 + 800 - total)).toBeLessThanOrEqual(1);
});
