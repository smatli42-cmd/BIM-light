// Vrstva prvku podle registru druhů (revize 63-1): kategorie druhu → vrstva, u anotace její skupina anotací.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { layerForCategory } from './effective.ts';
import { layerIdOf } from './item-layer.ts';

describe('revize 63-1: vrstva prvku z registru druhů', () => {
  it('revize 63-1: stěna, deska, schodiště a zábradlí mají vrstvu své kategorie', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const [slab] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.values(f.model.slabTypes)[0]?.id,
      rect: { a: vec(0, 0), b: vec(6000, 4000) },
    });
    const [stair, railing] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(1000, 1000),
      width: 1000,
      railings: 'right',
    });
    const d = f.model.display;
    expect(layerIdOf(f.model, wall)).toBe(layerForCategory(d, 'wall')?.id);
    expect(layerIdOf(f.model, slab as Id)).toBe(layerForCategory(d, 'slab')?.id);
    expect(layerIdOf(f.model, stair as Id)).toBe(layerForCategory(d, 'stair')?.id);
    expect(layerIdOf(f.model, railing as Id)).toBe(layerForCategory(d, 'railing')?.id);
    for (const id of [slab, stair, railing]) expect(layerIdOf(f.model, id as Id), id).toBeTruthy();
  });

  it('revize 63-1: kóta a 2D kresba mají svou skupinu anotací; neznámé id a skupina vrstvu nemají', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const [dim] = f.run('dimension.create', {
      kind: 'length',
      ref: { wallId: wall, face: 'ref' },
      viewId: f.viewId,
    });
    const [draft] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'line', a: vec(500, 5000), b: vec(2500, 5000) },
    });
    const [group] = f.run('group.create', { memberIds: [wall] });
    expect(layerIdOf(f.model, dim as Id)).toBe(f.model.dimensions[dim as Id]?.annotationLayerId);
    expect(layerIdOf(f.model, draft as Id)).toBe(f.model.drafts[draft as Id]?.annotationLayerId);
    expect(layerIdOf(f.model, draft as Id)).toBeTruthy();
    expect(layerIdOf(f.model, group as Id)).toBeNull();
    expect(layerIdOf(f.model, 'neexistuje')).toBeNull();
  });
});
