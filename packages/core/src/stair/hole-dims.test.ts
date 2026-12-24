// Kóta na otvoru, který si schodiště samo vyřízlo ve stropě (docs/revize/2026-12-24-data-ai.md).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { house, vec } from './test-house.ts';
import { stairHoles } from './opening.ts';

/** Schodiště s automatickým otvorem a šířkovou kótou na dvou jeho hranách. */
function dimensioned() {
  const e = house();
  e.slab(vec(-3000, -3000), vec(6000, 6000));
  const stairId = e.preset('straight');
  const hole = stairHoles(e.model(), stairId)[0]!;
  const ref = (edge: number) => ({ outline: 'slabOpening', ownerId: hole.id, edge });
  const viewId = Object.values(e.model().views).find((v) => v.storeyId === hole.storeyId)?.id;
  const [dim = ''] = e.call<string[]>('dimension.create', {
    kind: 'linear',
    refs: [ref(0), ref(2)],
    viewId,
  });
  expect(e.model().dimensions[dim]).toBeDefined();
  return { ...e, stairId, dim };
}

describe('revize 2026-12-24 RD-77: kóta na otvoru ze schodiště', () => {
  it('RD-77: smazané schodiště vezme s otvorem i jeho kótu', () => {
    const e = dimensioned();
    e.call('stair.delete', { stairIds: [e.stairId] });
    expect(e.model().dimensions[e.dim]).toBeUndefined();
    expect(checkIntegrity(e.model()).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('RD-77: posunuté schodiště kótu svého otvoru nechá', () => {
    const e = dimensioned();
    e.call('selection.move', { stairIds: [e.stairId], vector: { x: 300, y: 0, z: 0 } });
    expect(e.model().dimensions[e.dim]).toBeDefined();
  });
});
