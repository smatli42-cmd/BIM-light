// Testovací scéna „trouba a myčka v kuchyňské lince“ (docs/navrh-linka-spotrebice.md): hotová linka 2 400 s troubou a
// myčkou, stejná linka bez spotřebičů na zkoušení, starší linka hluboká 560 s troubou, myčka na volném konci a ostrůvek
// s troubou bez zad. Vymyšlené rozměry, jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

interface Row {
  readonly id: string | undefined;
  readonly cabs: readonly (string | undefined)[];
}

/** Linka dlouhá 2 400 bez horních skříněk; `more` = stěna za ní nebo jiná hloubka než u nové linky. */
function row(
  c: SampleContext,
  name: string,
  point: Vec2,
  more: { wallId?: string; depth?: number } = {},
): Row {
  const made = c.run('assembly.createRow', {
    ...{ kind: 'kitchen', storeyId: c.storeyId, point, width: 2400, upper: false, name },
    ...more,
  });
  return { id: made[0], cabs: made.slice(1, -1) };
}

const put = (c: SampleContext, template: string, cabinetId: string | undefined) =>
  c.run('item.place', { template, mount: { kind: 'slot', cabinetId } });

export const LINKA_SPOTREBICE_SCENE: Sample = {
  key: 'linka-spotrebice',
  title: 'Trouba a myčka v kuchyňské lince',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Nahoře vlevo hotová linka 2 400: trouba, myčka, dřez a zásuvky. Vedle stejná linka bez spotřebičů: dvojklik › ' +
    'Vestavby › vyber skříňku › Trouba nebo Myčka. Dole starší linka hluboká 560 (hláška a Prohloubit linku), myčka na ' +
    'konci linky (Přidat krycí bok) a ostrůvek s troubou (Přidat krycí záda). ' +
    'AI: „dej do první skříňky linky troubu a do druhé myčku“.',
  build(c) {
    const walls = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(-150, -150), vec(9750, -150), vec(9750, 6750), vec(-150, 6750)],
    });
    const wall = walls[2] ? { wallId: walls[2] } : {};
    const done = row(c, 'Linka s troubou a myčkou', vec(2100, 6300), wall);
    c.run('assembly.moveMember', { assemblyId: done.id, memberId: done.cabs[1], side: 'right' });
    put(c, 'oven', done.cabs[0]);
    put(c, 'dishwasher', done.cabs[2]);
    row(c, 'Linka na zkoušku', vec(6900, 6300), wall);
    put(c, 'oven', row(c, 'Starší linka 560', vec(300, 3000), { depth: 560 }).cabs[0]);
    put(c, 'dishwasher', row(c, 'Myčka na konci', vec(3500, 3000)).cabs[3]);
    put(c, 'oven', row(c, 'Ostrůvek', vec(6700, 2500)).cabs[0]);
  },
};
