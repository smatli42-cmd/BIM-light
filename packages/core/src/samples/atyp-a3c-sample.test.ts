// Scéna a3c (navrh-atyp-nabytek-2 kap. 5 A3 bod 5): kuchyňská sestava se styly čel.
import { expect, it } from 'vitest';
import { cabinetParts } from '../cabinet/parts.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 / A3 5 / ukázka a3c: tři styly čel, K1 sdílí jeden styl na dvířkách i zásuvkách', () => {
  const m = buildSample(findSample('a3c')!, sequentialIds());
  expect(Object.values(m.frontStyles).map((s) => s.name)).toEqual([
    'Rámová – dub',
    'Rámová se sklem',
    'Rámová s lamelami',
  ]);
  const [k1, k2, k3] = Object.values(m.cabinets);
  const names = (c: typeof k1) => cabinetParts(m, c!).map((r) => r.name);
  const count = (c: typeof k1, n: string) =>
    cabinetParts(m, c!)
      .filter((r) => r.name === n)
      .reduce((s, r) => s + r.count, 0);
  expect(count(k1, 'vlys svislý')).toBe(6);
  expect(count(k1, 'výplň deska')).toBe(3);
  expect(names(k2).some((n) => n.startsWith('sklo'))).toBe(true);
  expect(count(k3, 'lamela výplně')).toBeGreaterThan(0);
  expect(checkIntegrity(m)).toEqual([]);
});
