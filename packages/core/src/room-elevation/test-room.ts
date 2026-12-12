// Testovací koupelna pro rozvinutý pohled (jen testy): vnitřní líce 0…3000 × 0…2000 (Zdivo 300),
// okno ve stěně y = 2000 (sever), dveře ve stěně x = 0, obklad do 2100 nad soklem, malba, dlažba, obklad stropu.
import { vec } from '../geometry/index.ts';
import type { Fixture } from '../testing/fixture.ts';
import { tileLookOf } from '../testing/tile-look.ts';

export function testBath(f: Fixture) {
  const walls = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(3000, 2000),
  });
  const at = (pick: (x: number, y: number) => boolean) =>
    walls.find((id) => {
      const p = (f.model.elements[id] as unknown as { path: { start: { x: number; y: number } } }).path;
      return pick(p.start.x, p.start.y);
    }) as string;
  const north = at((_, y) => y > 1900);
  const west = at((x, y) => x < 100 && y < 1900);
  f.run('opening.create', { wallId: north, offset: 1000, width: 900, height: 600, sill: 1500 });
  f.run('opening.create', { wallId: west, offset: 600, width: 700, height: 1970, sill: 0 });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 1000), name: 'Koupelna' });
  const [ceilingId] = f.run('coveringType.create', {
    name: 'Obklad stropu 600',
    kind: 'tiling',
    appearanceId: tileLookOf(f, { width: 600, height: 600, joint: 0 }),
    align: 'center',
  });
  f.run('covering.setZones', {
    roomId,
    zones: [
      { typeId: 'cov-skirting-tiles', top: 100 },
      { typeId: 'cov-tiling-300x600', top: 2100 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  f.run('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
  f.run('covering.assign', { roomId, place: 'ceiling', typeId: ceilingId });
  return { walls, north, west, roomId: roomId as string };
}
