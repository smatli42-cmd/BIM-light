// Čísla za sebou u sestav s víc řadami a společným soklem (STAV-interier „Čísla za sebou“ 5 × navrh-nozky 6):
// podřízená čísla jdou řadu po řadě bez mezer, ať byly kusy vložené jakkoli; stejně vyrobené mají stejné.
import { describe, expect, it } from 'vitest';
import { BACK, lineOf, room, STRAIGHT, type Line, type Place } from '../furniture-assembly/rows-fixture.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { furnitureMarks } from './index.ts';
import { cabinetTypeKeys } from './type-key.ts';

const P = 'STAV-interier Čísla za sebou 5 / navrh-nozky 6';
/** Linka do L: horní řada zleva doprava, rameno od rohu dolů (čelo doleva); samé různé šířky. */
const ELL: readonly Place[] = [
  [0, 0, 0, 800],
  [800, 0, 0, 1000],
  [1240, 0, 270, 700],
  [1240, -700, 270, 600],
  [1240, -1300, 270, 500],
];
const ORDERS = [
  [0, 1, 2, 3, 4],
  [4, 3, 2, 1, 0],
  [3, 0, 4, 1, 2],
];

/** Podřízená čísla (A05.2 → 2) – hlavní číslo srovná až Popsat nebo Přečíslovat. */
const subs = (l: Line, ids: readonly Id[]) => ids.map((id) => Number(l.cab(id).mark.split('.')[1]));
const marksOf = (f: Fixture, ids: readonly Id[]) => ids.map((id) => furnitureMarks(f.model).get(id));
/** Linka s kusy vloženými v pořadí `order`; označení v pořadí `places`. */
function inserted(places: readonly Place[], order: readonly number[], style: 'legs' | 'recessed' | 'flush') {
  const l = lineOf(
    style,
    order.map((i) => places[i] as Place),
  );
  return { l, ids: places.map((_, i) => l.ids[order.indexOf(i)] as Id) };
}
/** Skříň volně vedle linky. */
const cab = (f: Fixture, x: number, y: number, width: number) =>
  f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(x, y), width },
    ...{ height: 820, depth: 560, plinth: 100, doors: 1, plinthStyle: 'recessed' },
  })[0] as Id;
/** Čísla kusů a výrobek si odpovídají: stejné číslo právě u stejných, řada 1..n bez mezer. */
function consistent(l: Line, ids: readonly Id[]) {
  const keys = ids.map((id) => cabinetTypeKeys(l.f.model).get(id));
  const seen = [...new Set(keys)];
  expect(ids.map((id) => l.cab(id).mark.split('.')[1])).toEqual(keys.map((k) => String(seen.indexOf(k) + 1)));
}

describe(`${P}: pořadí v sestavě po řadách`, () => {
  it.each(ORDERS.map((o) => [o]))(
    `${P}: linka do L vložená v pořadí %j se čísluje přes roh řadu po řadě`,
    (o) => {
      for (const style of ['legs', 'recessed', 'flush'] as const) {
        const { l, ids } = inserted(ELL, o, style);
        expect(subs(l, ids)).toEqual([1, 2, 3, 4, 5]);
        l.f.run('furniture.renumberMarks', {});
        expect(marksOf(l.f, ids)).toEqual([1, 2, 3, 4, 5].map((n) => `A01.${n}`));
      }
    },
  );

  it(`${P}: horní skříňky linky do L jdou po všech spodních, také po řadách`, () => {
    const f = fixture();
    const upper: readonly (Place | readonly [...Place, number])[] = [
      [1440, 0, 270, 650],
      [0, 200, 0, 750],
    ];
    const l = lineOf('legs', ELL, {}, f);
    const up = upper.map(
      ([x, y, angle, width]) =>
        f.run('cabinet.create', {
          ...{ storeyId: f.storeyId, point: vec(x, y), angle, width, elevation: 1400 },
          ...{ height: 700, depth: 360, plinth: 0, doors: 1 },
        })[0] as Id,
    );
    f.run('assembly.addMember', { assemblyId: l.aid, memberIds: up });
    expect(subs(l, [...l.ids, up[1]!, up[0]!])).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it(`${P}: ostrůvek zády k sobě se čísluje nejdřív přední a pak zadní řada`, () => {
    const l = lineOf('legs', [
      [0, 0, 0, 850],
      [850, 0, 0, 950],
      [1800, 1120, 180, 700],
      [1100, 1120, 180, 1100],
    ]);
    expect(subs(l, l.ids)).toEqual([1, 2, 3, 4]);
  });

  it.each(['legs', 'recessed', 'flush'] as const)(
    `${P}: stejné šířky – stejné číslo jen u stejně vyrobených (výřez a zkrácený bok), bez mezer (sokl %s)`,
    (style) => {
      for (const places of [
        ELL.map(([x, y, a], i): Place => [i === 1 ? 900 : x, i > 2 ? -900 * (i - 2) : y, a, 900]),
        [...STRAIGHT, ...BACK],
      ])
        for (const ends of ['full', 'between']) {
          const l = lineOf(style, places, { ends });
          consistent(l, l.ids);
          l.f.run('furniture.renumberMarks', {});
          consistent(l, l.ids);
        }
    },
  );
});

describe(`${P}: sestavy mezi volnými skříněmi`, () => {
  it(`${P}: Popsat a Přečíslovat dají lince do L, ostrůvku a skříním čísla za sebou; vyjmutá skříň se zařadí`, () => {
    const f = fixture();
    // Ostrůvek vznikl první, linka druhá, volné skříně nakonec.
    room(f, -3000, -6000, 1960, 720);
    const island = lineOf(
      'recessed',
      [
        [-1500, -1800, 0, 900],
        [-600, -1800, 0, 900],
      ],
      {},
      f,
    );
    // Sokl dokola má obálku od zad horní řady po čelo ostrůvku – řady tím nesmí splynout.
    const ell = lineOf('recessed', ELL, { returns: 'around' }, f);
    const free = [cab(f, -2800, 0, 900), cab(f, -1900, 0, 900)];
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(-1000, -5000) });
    f.run('furnitureLabel.addAll', { storeyId: f.storeyId, roomId });
    const heads = () =>
      [...free, ell.ids[0]!, island.ids[0]!].map((id) => furnitureMarks(f.model).get(id)?.split('.')[0]);
    expect(heads()).toEqual(['A01', 'A01', 'A02', 'A03']);
    consistent(ell, ell.ids);
    consistent(island, island.ids);
    f.run('furniture.renumberMarks', {});
    expect(heads()).toEqual(['A01', 'A01', 'A02', 'A03']);
    // Bez společného soklu a sestavy jsou skříňky ostrůvku stejné jako volné: žádná mezera ani zbylý výřez.
    f.run('assembly.dissolve', { assemblyId: island.aid });
    f.run('furniture.renumberMarks', {});
    expect(marksOf(f, [...free, ...island.ids])).toEqual(['A01', 'A01', 'A01', 'A01']);
    expect(f.model.furnitureAssemblies[ell.aid]?.mark).toBe('A02');
  });

  it(`${P}: kopie linky do L má stejné číslo i podřízená čísla`, () => {
    const l = lineOf('recessed', ELL);
    l.f.run('selection.copy', { cabinetIds: [...l.ids, l.plinth], vector: { x: 6000, y: 0 } });
    l.f.run('furniture.renumberMarks', {});
    const copies = Object.values(l.f.model.furnitureAssemblies).find((a) => a.id !== l.aid)!;
    expect(copies.mark).toBe('A01');
    expect(marksOf(l.f, copies.memberIds)).toEqual(marksOf(l.f, l.ids));
  });
});
