// Ukázka soklu po řadách (navrh-nozky, etapa 2).
import { expect, it } from 'vitest';
import { overlaps, short } from '../furniture-assembly/rows-fixture.ts';
import { plinthFindings } from '../furniture-assembly/plinth-legs.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-nozky 6 / 1–6 / ukázka: linka do L, ostrůvky, linka do U a dvě rovné řady mají sokl podle pravidel', () => {
  const m = buildSample(findSample('nozky-2')!, sequentialIds());
  const of = (name: string) => {
    const a = Object.values(m.furnitureAssemblies).find((x) => x.name === name)!;
    return short(Object.values(m.cabinets).find((c) => c.shared?.assemblyId === a.id)!);
  };
  // myčka lištu přeruší, v koutě pokos, oba volné konce se zalomí
  expect(of('Linka do L')).toEqual([
    'plinth 850 o-',
    'plinth-2 1506 -i',
    'plinth-l 510 o-',
    'plinth:2 1816 oi',
    'plinth:2-r 510 o-',
  ]);
  // zády k sobě: čtyři lišty, všude vnější roh
  expect(of('Ostrůvek')).toEqual([
    'plinth 1700 oo',
    'plinth-r 1020 oo',
    'plinth:2 1700 oo',
    'plinth:2-r 1020 oo',
  ]);
  // v místnosti kolem dokola
  expect(of('Samostatný ostrůvek')).toEqual([
    'plinth 1800 oo',
    'plinth-l 542 oo',
    'plinth-r 542 oo',
    'plinth-b 1800 oo',
  ]);
  // rameno v místnosti má sokl i za zády, u stěny končí kolmo
  expect(of('Linka do U')).toEqual([
    'plinth 916 oi',
    'plinth-l 560 oo',
    'plinth-b 1460 o-',
    'plinth:2 2512 ii',
    'plinth:3 916 oi',
    'plinth:3-r 560 o-',
  ]);
  // zapuštěný sokl končí v líci boku
  expect(of('Sokl přes celou délku')).toEqual(['plinth 2700 --']);
  // mezi krajními boky tlustými 18
  expect(of('Sokl mezi krajní boky')).toEqual(['plinth 2664 --']);
  // Ve všech sestavách ukázky se dílce neprotínají (navrh-nozky 6.1 / 3).
  for (const a of Object.values(m.furnitureAssemblies)) {
    const part = Object.values(m.cabinets).find((c) => c.shared?.assemblyId === a.id)!;
    expect(overlaps(m, [...a.memberIds, part.id])).toEqual([]);
  }
  expect(Object.values(m.cabinets).flatMap((c) => plinthFindings(m, c))).toEqual([]);
  expect(Object.values(m.worktops)).toHaveLength(1);
  expect(checkIntegrity(m)).toEqual([]);
});
