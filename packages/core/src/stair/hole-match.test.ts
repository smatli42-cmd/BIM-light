// Nález 24-2: otvor ve stropě ze schodiště drží svou úpravu podle polohy, ne podle pořadí na podlaží.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { stairHoles } from './opening.ts';

/** Přímé schodiště pod dvěma deskami s mezerou – dva otvory na jednom podlaží. */
function house() {
  const f = fixture();
  f.run('storey.update', { storeyId: f.storeyId, height: 3000 });
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const slab = (x0: number, x1: number) =>
    f.run('slab.create', { storeyId: up, typeId, rect: { a: vec(x0, -3000), b: vec(x1, 3000) } })[0]!;
  const slabs = [slab(-1000, 2900), slab(3800, 8000)];
  const [stairId = ''] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
    width: 1000,
  });
  const holes = () => stairHoles(f.model, stairId);
  const over = (slabId: string) => holes().filter((h) => h.hostIds.includes(slabId));
  return { f, slabs, holes, over };
}

describe('fronta 24-2: otvory schodiště po změně pořadí', () => {
  it.each([0, 1])('fronta 24-2: deska %i zmizí – otvor ve druhé zůstane jeden a stejný', (lost) => {
    for (const lockedOne of [0, 1]) {
      const { f, slabs, holes, over } = house();
      expect(holes()).toHaveLength(2);
      const hole = over(slabs[lockedOne]!)[0]!;
      const outline = hole.outline.map((p) => ({ x: p.x, y: p.y > 0 ? p.y + 50 : p.y - 50 }));
      f.run('slabOpening.setOutline', { openingId: hole.id, outline });
      const kept = over(slabs[1 - lost]!)[0]!;
      f.run('selection.delete', { slabIds: [slabs[lost]] });
      expect(over(slabs[1 - lost]!).map((h) => [h.id, h.outline])).toEqual([[kept.id, kept.outline]]);
    }
  });
});
