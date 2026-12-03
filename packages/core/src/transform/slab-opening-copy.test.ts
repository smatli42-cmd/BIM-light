// Kopie otvoru v desce, který vyřízlo schodiště (revize 07-1, 18-2): kopie nesmí tvrdit, že patří témuž
// schodišti – jinak ji přepočet schodiště vrátí na místo originálu a v desce jsou dva otvory přes sebe.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';

/** 1.NP a 2.NP, strop 20 × 6 m nad 1.NP a rovné schodiště, které v něm vyřízne otvor. */
function setup() {
  const f = fixture();
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const [second] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  f.run('slab.create', {
    storeyId: second,
    typeId,
    rect: { a: vec(0, 0), b: vec(20000, 6000) },
    topOffset: 0,
  });
  const [stair] = f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape: 'straight',
    origin: vec(900, 900),
    width: 1000,
  });
  const holes = () => Object.values(f.model.slabOpenings);
  const hole = holes()[0];
  if (!hole) throw new Error('schodiště nevyřízlo otvor');
  return { f, stair: stair as Id, hole, holes };
}

const minX = (pts: readonly { x: number }[]) => Math.min(...pts.map((p) => p.x));

describe('revize 07-1, 18-2: kopie otvoru schodiště', () => {
  it('revize 07-1: kopie otvoru schodiště je samostatný otvor na novém místě', () => {
    const { f, hole, holes } = setup();
    const [copyId] = f.run('selection.copy', { slabOpeningIds: [hole.id], vector: { x: 8000, y: 0 } });
    expect(holes()).toHaveLength(2);
    const copy = f.model.slabOpenings[copyId as Id];
    expect(copy?.generator).toBeUndefined();
    expect(minX(copy?.outline ?? [])).toBeCloseTo(minX(hole.outline) + 8000, 3);
    expect(f.model.slabOpenings[hole.id]).toEqual(hole);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 07-1: otočená kopie otvoru schodiště je samostatný otvor', () => {
    const { f, hole, holes } = setup();
    const [copyId] = f.run('selection.transform', {
      slabOpeningIds: [hole.id],
      rotate: { center: vec(10000, 3000), angleDeg: 180 },
      copy: true,
    });
    expect(holes()).toHaveLength(2);
    expect(f.model.slabOpenings[copyId as Id]?.generator).toBeUndefined();
    expect(f.model.slabOpenings[hole.id]).toEqual(hole);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 18-2: slabOpening.move s copy udělá samostatný otvor', () => {
    const { f, hole, holes } = setup();
    const [copyId] = f.run('slabOpening.move', {
      openingIds: [hole.id],
      vector: { x: 8000, y: 0 },
      copy: true,
    });
    expect(holes()).toHaveLength(2);
    expect(f.model.slabOpenings[copyId as Id]?.generator).toBeUndefined();
    expect(minX(f.model.slabOpenings[copyId as Id]?.outline ?? [])).toBeCloseTo(minX(hole.outline) + 8000, 3);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 07-1: kopie schodiště i s jeho otvorem – otvor si vyřízne kopie schodiště, nezdvojí se', () => {
    const { f, stair, hole, holes } = setup();
    f.run('selection.copy', { stairIds: [stair], slabOpeningIds: [hole.id], vector: { x: 8000, y: 0 } });
    expect(Object.keys(f.model.stairs)).toHaveLength(2);
    expect(holes()).toHaveLength(2);
    expect(new Set(holes().map((o) => o.generator?.generatorId)).size).toBe(2);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
