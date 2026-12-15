// Scéna atyp-a3a (navrh-atyp-nabytek-2 kap. 5 A3a): knihovna profilů (vlys 60 ze šablony, nakreslená tyč
// s otvorem a kótou, trubka z parametrů) a šatna s tyčí z vlastního profilu.
import { expect, it } from 'vitest';
import { cabinetRails } from '../cabinet/rails.ts';
import { sequentialIds } from '../ids/index.ts';
import { profileSize } from '../profile/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 A3a / ukázka atyp-a3a: tři profily v knihovně, tyč šatny A31 z nakresleného profilu', () => {
  const m = buildSample(findSample('atyp-a3a')!, sequentialIds());
  const byName = Object.fromEntries(Object.values(m.profiles).map((p) => [p.name, p]));
  expect(Object.keys(byName).sort()).toEqual(['Trubka 30 × 2', 'Tyč ovál 40 × 20', 'Vlys 60']);
  expect(profileSize(byName['Vlys 60']!)).toEqual({ width: 60, height: 20 });
  expect(profileSize(byName['Tyč ovál 40 × 20']!)).toEqual({ width: 40, height: 20 });
  const a31 = Object.values(m.cabinets ?? {}).find((x) => x.mark === 'A31')!;
  expect(cabinetRails(a31)[0]!.profile?.name).toBe('Tyč ovál 40 × 20');
});
