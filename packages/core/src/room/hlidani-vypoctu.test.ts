// Doplněno podle schválných chyb (revize 29. 12. 2026): výpočty místnosti, které dřív nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { glassArea, roomDaylight } from './daylight.ts';
import { roomGeometry } from './geometry.ts';

const N = 'navrh-stresni-okna E4 (osvětlení 1/10 podlahy)';

/** Dvě místnosti vedle sebe (4 × 3 m a zbytek) s příčkou x = 4000. */
function twoRooms() {
  const f = fixture();
  const [, wall] = room(f, 8000, 3000);
  f.line(vec(4000, 0), vec(4000, 3000), { typeId: f.type('Příčka 125') });
  const add = (x: number) => f.run('room.create', { storeyId: f.storeyId, point: vec(x, 1500) })[0] as Id;
  const [left, right] = [add(1000), add(6000)];
  const glass = (id: Id) => roomDaylight(f.model).find((r) => r.roomId === id)?.wallGlass;
  return { f, wall, left, right, glass };
}
/** Okno šířky 1200 ve spodní stěně, střed v `x`; vrací plochu jeho skla. */
function windowAt(f: Fixture, wallId: Id, offset: number): number {
  const [id = ''] = f.run('window.place', { wallId, template: 'okno-1k', offset });
  const o = f.model.openings[id];
  const type = f.model.windowTypes[o?.fill?.typeId ?? ''];
  if (!o?.fill || !type) throw new Error('okno se nevložilo');
  return glassArea({ type, fill: o.fill, width: o.width, height: o.height, frameDepth: 0 });
}

describe(`${N}: okna ve stěnách`, () => {
  it(`${N}: sklo okna se započte jen místnosti, na jejíž obvod okno sedí, a okna se sčítají`, () => {
    const { f, wall, left, right, glass } = twoRooms();
    expect([glass(left), glass(right)]).toEqual([0, 0]);
    const one = windowAt(f, wall, 1000);
    expect(one).toBeGreaterThan(0.3e6);
    expect(glass(left)).toBeCloseTo(one, 0);
    expect(glass(right)).toBe(0);
    const two = windowAt(f, wall, 5500);
    expect(glass(left)).toBeCloseTo(one, 0);
    expect(glass(right)).toBeCloseTo(two, 0);
    windowAt(f, wall, 2500);
    expect(glass(left)).toBeCloseTo(2 * one, 0);
  });

  it(`${N}: dveře a prázdný otvor osvětlení nepřidají`, () => {
    const { f, wall, left, glass } = twoRooms();
    f.run('window.place', { wallId: wall, template: 'dvere-1k', offset: 1000 });
    f.run('opening.create', { wallId: wall, offset: 2500, width: 600, height: 600, sill: 900 });
    expect(glass(left)).toBe(0);
  });

  it(`${N}: okno jiného podlaží nad stejným místem se nezapočte`, () => {
    const { f, left, glass } = twoRooms();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = f.line(vec(0, 0), vec(8000, 0), { storeyId: up });
    windowAt(f, upper, 1000);
    expect(glass(left)).toBe(0);
  });
});

describe('ČSN 73 4301: podkroví zčásti pod rovným stropem', () => {
  it('ČSN 73 4301: část bez střechy nad sebou se počítá celá, i do podílu s výškou ≥ 2,30 m', () => {
    const f = fixture();
    room(f, 10000, 6000);
    // Pult jen nad levou polovinou, spodní líc všude mezi 1,30 a 2,30 m.
    f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 5, refOffset: 2000 },
      rect: { a: { x: -300, y: -300 }, b: { x: 5000, y: 6300 } },
    });
    const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(7000, 3000) });
    const r = f.model.rooms[id];
    if (!r) throw new Error('místnost nevznikla');
    const g = roomGeometry(f.model, r);
    expect(g.attic).not.toBeNull();
    expect(g.attic?.lowArea).toBe(0);
    expect(g.area).toBeCloseTo(60e6, -3);
    // Vpravo od střechy je plná výška (5 z 10 m délky), vlevo nikde 2,30 m.
    expect(g.attic?.highShare).toBeCloseTo(0.5, 1);
    expect(g.attic?.minHeight).toBeGreaterThan(1300);
    expect(g.attic?.minHeight).toBeLessThan(2300);
  });
});
