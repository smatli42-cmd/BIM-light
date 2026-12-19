// Scéna sestavy (navrh-atyp-nabytek-2 kap. 5 A5): linka ze 4 skříněk s krycí deskou, pracovní místo.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { assemblyList } from '../queries/assemblies.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 / A5 / ukázka sestavy: linka 4 členy + krycí deska, pracovní místo stůl + kontejner + 2 paravany', () => {
  const m = buildSample(findSample('sestavy')!, sequentialIds());
  const list = assemblyList.run(m, {}) as {
    name: string;
    members: { name: string }[];
    sharedParts: unknown[];
  }[];
  const kitchen = list.find((a) => a.name === 'Kuchyňská linka')!;
  expect(kitchen.members).toHaveLength(4);
  expect(kitchen.sharedParts).toHaveLength(1);
  const place = list.find((a) => a.name === 'Pracovní místo')!;
  expect(place.members.map((x) => x.name).sort()).toEqual(
    ['Kontejner', 'Paravan boční', 'Paravan čelní', 'Pracovní stůl'].sort(),
  );
  const screens = Object.values(m.cabinets).filter((c) => c.name.startsWith('Paravan'));
  expect(screens.map((c) => c.boards.length)).toEqual([1, 1]);
  expect(checkIntegrity(m)).toEqual([]);
});
