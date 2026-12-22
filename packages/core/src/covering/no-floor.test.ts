// Sokl podél otvoru schodiště (fronta-nalezu-2 DP-17): kde není podlaha, není lišta ani její pás.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { roomSurfaces } from './surfaces.ts';

/** Místnost 4 × 3 m na desce; sokl 80 mm, nad ním malba. `hole` = otvor 1 × 2 m podél levé stěny. */
function hall(hole: boolean) {
  const f = fixture();
  const walls = room(f);
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id as Id;
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId },
    rect: { a: vec(-300, -300), b: vec(4300, 3300) },
  });
  if (hole)
    f.run('slabOpening.create', {
      ...{ storeyId: f.storeyId, slabIds: [slabId] },
      outline: [vec(0, 500), vec(1000, 500), vec(1000, 2500), vec(0, 2500)],
    });
  const [roomId = ''] = f.run('room.create', {
    ...{ storeyId: f.storeyId, point: vec(3000, 1500), number: '2.01', name: 'Hala' },
    top: { kind: 'height', value: 2600 },
  });
  f.run('covering.setZones', {
    roomId,
    zones: [
      { typeId: 'cov-skirting-tiles', top: 80 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  const list = roomSurfaces(f.model, f.model.rooms[roomId]!).filter((s) => s.place === 'wall');
  const of = (wallId: Id, typeId: string) => list.filter((s) => s.wallId === wallId && s.typeId === typeId);
  return { left: walls[0], list, of };
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

describe('fronta-nalezu-2 / DP-17: sokl podél otvoru v podlaze', () => {
  it('bez otvoru jde sokl po celé stěně', () => {
    const h = hall(false);
    expect(sum(h.of(h.left, 'cov-skirting-tiles').map((s) => s.length))).toBeCloseTo(3000, 0);
  });

  it('podél otvoru 2 m lišta chybí v délce i v ploše a pás vymaluje malba nad ní', () => {
    const [whole, h] = [hall(false), hall(true)];
    const skirt = h.of(h.left, 'cov-skirting-tiles');
    expect(sum(skirt.map((s) => s.length))).toBeCloseTo(1000, 0);
    expect(sum(skirt.map((s) => s.area))).toBeCloseTo(1000 * 80, -2);
    const paint = (x: typeof h) => sum(x.of(x.left, 'cov-paint-white').map((s) => s.area));
    expect(paint(h) - paint(whole)).toBeCloseTo(2000 * 80, -2);
    // Ostatní stěny u otvoru neleží, jejich sokl zůstane celý; plocha stěn dohromady stejná.
    const rest = (x: typeof h) => sum(x.list.filter((s) => s.wallId !== x.left).map((s) => s.length));
    expect(rest(h)).toBeCloseTo(rest(whole), 0);
    const all = (x: typeof h) => sum(x.list.map((s) => s.area));
    expect(all(h)).toBeCloseTo(all(whole), -2);
  });
});
