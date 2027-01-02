// Stěna, která nedosahuje k podlaze, místnost nezmenší ani nerozdělí (nález z praxe 2026-12-28).
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec } from '../geometry/index.ts';
import { polygonsArea, planePolygon } from '../covering/polygon.ts';
import { fixture, room } from '../testing/fixture.ts';
import { findWall, wallSection } from '../wall/queries.ts';
import { wallLoop } from '../slab/wall-loop.ts';
import { footLevel, hangingPrisms, wallFeet } from './hanging.ts';
import { roomInfo } from './queries.ts';
import { roomGeometry } from './geometry.ts';

const P = 'prvky stavby 9 / nález 2026-12-28';

/** Místnost 8 × 6 m rozdělená v x = 4000 stěnou se spodkem `base` a vrškem `top` nad podlahou. */
function split(base: number, top = 3000, floorOffset = 0) {
  const f = fixture();
  room(f, 8000, 6000);
  const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 3000) });
  if (floorOffset) f.run('room.update', { roomId: r!, floorOffset });
  const whole = roomGeometry(f.model, f.model.rooms[r!]!);
  const height = { baseStoreyId: f.storeyId, baseOffset: base, top: { kind: 'height', value: top - base } };
  const [w] = f.run('wall.create', {
    ...{ storeyId: f.storeyId, typeId: f.type('Příčka 125'), height },
    path: { kind: 'line', start: vec(4000, 0), end: vec(4000, 6000) },
  });
  const g = roomGeometry(f.model, f.model.rooms[r!]!);
  return { f, whole, g, wallId: w!, room: f.model.rooms[r!]! };
}

describe('stěna nad podlahou', () => {
  it(`${P}: stěna od 2,1 m místnost nerozdělí, plocha a obvod se nezmění, objem je menší o její hmotu`, () => {
    const { whole, g, f, wallId, room: r } = split(2100, 2500);
    expect(g.outline).toEqual(whole.outline);
    expect(g.holes).toEqual([]);
    expect(g.area).toBeCloseTo(whole.area, 3);
    expect(g.perimeter).toBeCloseTo(whole.perimeter, 3);
    const depth = Math.max(...g.outline.map((p) => p.y)) - Math.min(...g.outline.map((p) => p.y));
    const { thickness } = wallSection(f.model, findWall(f.model, wallId)!);
    expect(whole.volume - g.volume).toBeCloseTo(depth * thickness * 400, -3);
    // Oba líce stěny jsou ve výkazu povrchů, každý 400 mm vysoký.
    const sides = roomSurfaces(f.model, r).filter((s) => s.wallId === wallId && s.place === 'wall');
    expect(new Set(sides.map((s) => s.side))).toEqual(new Set(['ref', 'opp']));
    for (const s of sides) expect(s.area / (s.faceLength ?? 1)).toBeCloseTo(400, 0);
  });

  it(`${P}: příčka kabiny s mezerou 150 mm místnost dál dělí`, () => {
    const { whole, g } = split(150);
    expect(g.area).toBeLessThan(whole.area * 0.55);
  });

  it(`${P}: na zvýšené podlaze +600 stěna od +600 místnost dělí`, () => {
    const { whole, g } = split(600, 3000, 600);
    expect(g.area).toBeLessThan(whole.area * 0.55);
  });

  it(`${P}: obvod pro desku stěna nad podlahou nedělí, klik na ni ho ale najde`, () => {
    const { f, wallId } = split(1500);
    const main = { kind: 'main' } as const;
    const other = Object.values(f.model.elements).find((e) => e.category === 'wall' && e.id !== wallId)!;
    const loop = (id: string) => wallLoop(f.model, f.storeyId, 'new', main, id, vec(2000, 3000));
    expect(polygonsArea(planePolygon(loop(other.id)!.outline))).toBeGreaterThan(40e6);
    expect(polygonsArea(planePolygon(loop(wallId)!.outline))).toBeLessThan(26e6);
  });

  it(`${P}: stěna se šikmým spodkem ubírá jen tam, kde k podlaze dosáhne`, () => {
    const f = fixture();
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'shed', slope: 20, overhang: 0 },
      ...{ rect: { a: vec(0, 0), b: vec(6000, 8000) }, refOffset: -1500 },
    });
    const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 3000 } };
    const [w] = f.run('wall.create', {
      ...{ storeyId: f.storeyId, typeId: f.type('Příčka 125'), height },
      path: { kind: 'line', start: vec(3000, 500), end: vec(3000, 7500) },
    });
    f.run('wall.attachRoofBase', { wallIds: [w!], roofId });
    const feet = wallFeet(f.model, findWall(f.model, w!)!, footLevel(f.model, f.storeyId));
    const area = (rs: readonly (readonly { x: number; y: number }[])[]) =>
      rs.reduce((s, r) => s + polygonsArea(planePolygon(r)), 0);
    const [floor, over] = [area(feet.floor), area(feet.hanging.map((p) => p.polygon))];
    expect(floor).toBeGreaterThan(1e5);
    expect(over).toBeGreaterThan(1e5);
  });

  it('RP3112-1 / stěny nad podlahou v místnosti: po změně stěny, výšky podlahy i obrysu se počítají znovu', () => {
    const { f, wallId, room: r } = split(2100, 2500);
    const info = () => hangingPrisms(f.model, f.model.rooms[r.id]!, roomInfo(f.model, f.model.rooms[r.id]!));
    const x = () => Math.min(...info().flatMap((p) => p.polygon.map((q) => q.x)));
    const before = x();
    f.run('wall.move', { wallIds: [wallId], vector: vec(500, 0) });
    expect(x()).toBeCloseTo(before + 500, 3);
    // Týž model, jiný obrys: platí obrys, na který se ptám.
    const room0 = f.model.rooms[r.id]!;
    const left = [vec(200, 200), vec(1000, 200), vec(1000, 5000), vec(200, 5000)];
    expect(hangingPrisms(f.model, room0, { outline: left })).toEqual([]);
    expect(info().length).toBeGreaterThan(0);
    f.run('room.update', { roomId: r.id, floorOffset: 2100 });
    expect(info()).toEqual([]);
  });
});
