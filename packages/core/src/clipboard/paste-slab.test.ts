// Deska sleduje stěny, DS1b (návrh deska-sleduje-stěny 3.2 bod 11): kopie desky i se stěnami se naváže na kopie
// stěn; kopie samotné desky se naváže dotykem v novém místě (obvykle na nic).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { getSlab } from '../slab/queries.ts';
import { slabArea } from '../slab/geometry.ts';
import { errors, pack, project, roomWalls } from './testing.ts';

function house() {
  const p = project(1);
  const walls = roomWalls(p);
  const [slabId] = p.run('slab.create', {
    storeyId: p.storeyId,
    typeId: p.byName('slabTypes', 'Podlaha anhydrit 150'),
    outline: [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)],
  });
  return { p, walls, slabId: slabId as Id };
}

describe('navrh-deska-sleduje-steny / 3.2 bod 11: kopie se stěnami ve schránce', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 11: deska i se stěnami – vazby hran ukazují na kopie stěn', () => {
    const { p, walls, slabId } = house();
    const t = project(2);
    const made = t.run('clipboard.paste', {
      package: pack(p, { ids: [...walls, slabId] }),
      storeyId: t.storeyId,
      point: vec(10000, 0),
    });
    const copyWalls = made.filter((id) => t.model.elements[id]?.category === 'wall');
    const copy = getSlab(t.model, made.find((id) => t.model.elements[id]?.category === 'slab') as Id);
    expect(copy.edges?.filter((e) => e.link)).toHaveLength(4);
    const ids = copy.edges?.flatMap((e) => e.link?.wallIds ?? []) ?? [];
    expect(ids.every((id) => copyWalls.includes(id))).toBe(true);
    // Kopie stěny táhne kopii hrany.
    t.run('wall.move', { wallIds: [copyWalls[1] as Id], vector: vec(1000, 0) });
    expect(slabArea(getSlab(t.model, copy.id))).not.toBe(12e6);
    expect(errors(t.model)).toEqual([]);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 11: samotná deska – nenaváže se na původní stěny, jen dotykem v novém místě', () => {
    const { p, slabId } = house();
    const t = project(2);
    const made = t.run('clipboard.paste', {
      package: pack(p, { ids: [slabId] }),
      storeyId: t.storeyId,
      point: vec(10000, 0),
    });
    const copy = getSlab(t.model, made[0] as Id);
    expect(copy.edges?.some((e) => e.link)).toBe(false);
    expect(errors(t.model)).toEqual([]);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 11: samotná deska vložená na stěny cílového projektu se naváže dotykem', () => {
    const { p, slabId } = house();
    const t = project(2);
    roomWalls(t);
    const made = t.run('clipboard.paste', {
      package: pack(p, { ids: [slabId] }),
      storeyId: t.storeyId,
      point: vec(2000, 1500),
    });
    const copy = getSlab(t.model, made[0] as Id);
    expect(copy.outline).toEqual(getSlab(p.model, slabId).outline);
    expect(copy.edges?.filter((e) => e.link)).toHaveLength(4);
  });
});
