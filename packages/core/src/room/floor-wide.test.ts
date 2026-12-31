// Podlaha v širokém otvoru, ke kterému přiléhá víc místností (nález z praxe 2026-12-28).
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { slabArea } from '../slab/geometry.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { roomFloorShape } from './floor.ts';
import { roomInfo } from './queries.ts';

const P = 'základ 14 / nález 2026-12-28 podlaha v širokém otvoru';
const DEPTH = 5000;

interface Setup {
  /** Příčky (osa) od zdi s otvorem k protější zdi. */
  readonly partitions: readonly (readonly [Vec2, Vec2])[];
  /** Body v místnostech. */
  readonly rooms: readonly Vec2[];
  readonly width?: number;
  readonly L?: number;
}

/** Dům L × 5 m po vnitřním líci, zeď y = 0 (tloušťka 300 ven) s otvorem k podlaze uprostřed. */
function setup({ partitions, rooms, width = 9600, L = 12000 }: Setup) {
  const f = fixture();
  const c = [vec(0, 0), vec(L, 0), vec(L, DEPTH), vec(0, DEPTH)];
  const walls = c.map((a, i) => f.line(a, c[(i + 1) % 4]!, { referenceLine: 'opp-face' }));
  const front = walls[0]!;
  const typeId = f.type('Příčka 100');
  for (const [a, b] of partitions) f.line(a, b, { typeId, referenceLine: 'axis' });
  const [o] = f.run('opening.create', {
    ...{ wallId: front, offset: (L - width) / 2, width, height: 2400, sill: 0 },
  });
  const ids = rooms.map((point) => f.run('room.create', { storeyId: f.storeyId, point })[0]!);
  return { f, front, opening: o!, ids };
}

/** O kolik je podlaha větší než místnost (m²) = plocha pruhu v otvoru. */
function strip(f: Fixture, id: string): number {
  const room = f.model.rooms[id]!;
  const g = roomInfo(f.model, room);
  const s = roomFloorShape(f.model, room, g);
  const xs = (pts: readonly Vec2[]) => pts.map((p) => p.x);
  expect(Math.min(...xs(s.outline))).toBeGreaterThanOrEqual(Math.min(...xs(g.outline)) - 1);
  expect(Math.max(...xs(s.outline))).toBeLessThanOrEqual(Math.max(...xs(g.outline)) + 1);
  return (s.area - g.area) / 1e6;
}

const up = (x: number, top = x) => [vec(x, 0), vec(top, DEPTH)] as const;

describe(P, () => {
  it(`${P}: příčka uprostřed – každá místnost dostane jen svou část, vázané podlahy i povrchy stejně`, () => {
    const { f, ids } = setup({ partitions: [up(6000)], rooms: [vec(2000, 2000), vec(9000, 2000)] });
    for (const id of ids) expect(strip(f, id)).toBeCloseTo(4.75 * 0.15, 3);
    const type = Object.values(f.model.slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!.id;
    for (const id of ids) {
      const [s] = f.run('slab.create', { storeyId: f.storeyId, typeId: type, roomId: id });
      const area = roomInfo(f.model, f.model.rooms[id]!).area / 1e6;
      expect(slabArea(getSlab(f.model, s!)) / 1e6).toBeCloseTo(area + 4.75 * 0.15, 3);
      const floor = roomSurfaces(f.model, f.model.rooms[id]!).filter((x) => x.place === 'floor');
      expect(floor.reduce((t, x) => t + x.area, 0) / 1e6).toBeCloseTo(area + 4.75 * 0.15, 3);
    }
  });

  it(`${P}: místnost užší než otvor (zádveří) – pruh ji nepřesáhne na žádné straně`, () => {
    const { f, ids } = setup({
      partitions: [up(4000), up(6000)],
      rooms: [vec(5000, 2000), vec(2000, 2000), vec(9000, 2000)],
      width: 2600,
      L: 10000,
    });
    // Otvor 3700–6300: zádveří 4050–5950, sousedé 250 a 250.
    expect(ids.map((id) => strip(f, id))).toEqual([
      expect.closeTo(1.9 * 0.15, 3),
      expect.closeTo(0.25 * 0.15, 3),
      expect.closeTo(0.25 * 0.15, 3),
    ]);
  });

  it(`${P}: otvor ve vnitřní stěně – každá strana se dělí svou příčkou, zbytek druhé strany stojí`, () => {
    const f = fixture();
    const c = [vec(0, -4000), vec(8000, -4000), vec(8000, 4000), vec(0, 4000)];
    c.forEach((a, i) => f.line(a, c[(i + 1) % 4]!, { referenceLine: 'opp-face' }));
    const mid = f.line(vec(0, 0), vec(8000, 0), { referenceLine: 'axis' });
    f.line(vec(3000, 0), vec(3000, 4000), { typeId: f.type('Příčka 100'), referenceLine: 'axis' });
    f.run('opening.create', { wallId: mid, offset: 1000, width: 6000, height: 2400, sill: 0 });
    const ids = [vec(1000, 2000), vec(6000, 2000), vec(4000, -2000)].map(
      (point) => f.run('room.create', { storeyId: f.storeyId, point })[0]!,
    );
    expect(ids.map((id) => strip(f, id))).toEqual([
      expect.closeTo(1.95 * 0.15, 3),
      expect.closeTo(3.95 * 0.15, 3),
      expect.closeTo(6 * 0.15, 3),
    ]);
  });

  it(`${P}: šikmá příčka – dělí se tam, kde se dotýká líce`, () => {
    const { f, ids } = setup({ partitions: [up(5000, 8000)], rooms: [vec(2000, 2000), vec(10000, 2000)] });
    const [a, b] = ids.map((id) => strip(f, id) / 0.15) as [number, number];
    // Šikmá stopa příčky 100 na líci je nejvýš 100 / cos(atan(3/5)) = 117 mm (rovně uříznutý konec míň).
    expect(a + b).toBeGreaterThan(9.6 - 0.118);
    expect(a + b).toBeLessThan(9.6 - 0.05);
    expect(a).toBeGreaterThan(5 - 0.059 - 1.2);
    expect(a).toBeLessThan(5 - 1.2 + 0.001);
  });

  it(`${P}: nastavení celá jedné straně a žádná platí i pro rozdělený pruh`, () => {
    const { f, ids, opening } = setup({
      partitions: [up(6000)],
      rooms: [vec(2000, 2000), vec(9000, 2000)],
    });
    const all = (split: string) => {
      f.run('opening.setFloorSplit', { openingIds: [opening], split });
      return ids.map((id) => strip(f, id));
    };
    const [x, y] = [all('ref'), all('opp')];
    const full = [expect.closeTo(4.75 * 0.3, 3), expect.closeTo(4.75 * 0.3, 3)];
    expect([x, y]).toContainEqual(full);
    expect([x, y]).toContainEqual([0, 0]);
    expect(all('none')).toEqual([0, 0]);
  });

  it(`${P}: část otvoru vyplněná jinou zdí podlahu nemá`, () => {
    const { f, ids } = setup({ partitions: [], rooms: [vec(2000, 2000)] });
    expect(strip(f, ids[0]!)).toBeCloseTo(9.6 * 0.15, 3);
    // Nová zeď v otvoru od 4 000 do 7 000, v líci místnosti, přes celou tloušťku.
    f.line(vec(4000, 0), vec(7000, 0), { referenceLine: 'opp-face' });
    expect(strip(f, ids[0]!)).toBeCloseTo((9.6 - 3) * 0.15, 3);
  });
});

describe('nález z praxe 2026-12-30: dveře nové zdi v širokém otvoru staré zdi', () => {
  const N = 'základ 14 / nález z praxe 2026-12-30 podlaha ve dveřích';

  it(`${N}: nová zeď stojí v širokém otvoru, podlaha vede do jejích dveří`, () => {
    const { f, ids } = setup({ partitions: [], rooms: [vec(2000, 2000)] });
    const infill = f.line(vec(4000, 0), vec(8000, 0), { referenceLine: 'opp-face' });
    const walled = strip(f, ids[0]!);
    expect(walled).toBeCloseTo((9.6 - 4) * 0.15, 3);
    f.run('opening.create', { wallId: infill, offset: 1000, width: 2000, height: 2100, sill: 0 });
    expect(strip(f, ids[0]!)).toBeCloseTo(walled + 2 * 0.15, 3);
  });

  it(`${N}: tenčí zeď zapuštěná v otvoru – podlaha vede do dveří, i když zabírají jen její část`, () => {
    const { f, ids } = setup({ partitions: [], rooms: [vec(2000, 2000)] });
    // Příčka 100 osou 150 mm za lícem: v polovině otvoru (150) zabere 50 mm.
    const typeId = f.type('Příčka 100');
    const infill = f.line(vec(1200, -150), vec(10800, -150), { typeId, referenceLine: 'axis' });
    expect(strip(f, ids[0]!)).toBeCloseTo(9.6 * 0.1, 3);
    f.run('opening.create', { wallId: infill, offset: 4000, width: 900, height: 2100, sill: 0 });
    expect(strip(f, ids[0]!)).toBeCloseTo(9.6 * 0.1 + 0.9 * 0.05, 3);
  });
});
