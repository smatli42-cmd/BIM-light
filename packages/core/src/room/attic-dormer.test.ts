// Zkušební stavby 2026-12-29, nález 3-2: vikýř se stropem výš než výška místnosti ubral z plochy i objemu podkroví
// celý svůj otvor – místnost ho měla „pod 1,30 m“, i když je v něm přes 3 m.
import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { roomGeometry } from './index.ts';
import type { Room } from './types.ts';

function attic(frontHeight: number | null) {
  const f = fixture();
  room(f, 11400, 8400);
  const { storeyId } = f;
  const typeId = 'roof-type-tiles-240';
  const rect = { a: { x: -300, y: -300 }, b: { x: 11700, y: 8700 } };
  const [roofId] = f.run('roof.create', { storeyId, typeId, rect, shape: 'hip', slope: 40, refOffset: 1000 });
  const front = { eaveDistance: 600, width: 4000, frontHeight, roofTo: 'slope', slope: 10 };
  if (frontHeight) f.run('dormer.create', { roofId, edge: 0, along: 6000, ...front });
  const [roomId] = f.run('room.create', { storeyId, point: { x: 3000, y: 5000 } });
  return roomGeometry(f.model, f.model.rooms[roomId as string] as Room);
}

describe('zkušební stavby 3-2: plocha a objem podkroví s vikýřem', () => {
  it.each([
    ['strop vikýře nad výškou místnosti', 1500],
    ['strop vikýře pod výškou místnosti', 1000],
  ])('%s: plocha se vikýřem nezmenší a objem vzroste', (_n, height) => {
    const [without, dormer] = [attic(null), attic(height)];
    expect(without.attic?.lowArea).toBeGreaterThan(0);
    expect(dormer.attic?.lowArea).toBeCloseTo(without.attic?.lowArea ?? 0, -2);
    expect(dormer.volume).toBeGreaterThan(without.volume);
  });
});
