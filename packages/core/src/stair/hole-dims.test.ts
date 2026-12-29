// Kóta na otvoru, který si schodiště samo vyřízlo ve stropě (docs/revize/2026-12-24-data-ai.md).
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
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

describe('revize 2026-12-24 RD-89: otvor schodiště v podlaze podle místnosti', () => {
  it.each([
    ['posun o 20 m', 'selection.move', { vector: { x: 20000, y: 0, z: 0 } }],
    ['otočení o 90°', 'selection.transform', { rotate: { center: vec(0, 0), angleDeg: 90 } }],
  ])('RD-89: %s celého domu nechá otvor ve stropě i v podlaze', (_n, name, params) => {
    const e = house();
    const corners = [vec(-1000, -1000), vec(6000, -1000), vec(6000, 3000), vec(-1000, 3000)];
    const typeId = Object.keys(e.model().wallTypes)[0];
    const wallIds = corners.map((start, i) => {
      const path = { kind: 'line', start, end: corners[(i + 1) % 4] };
      return e.call<string[]>('wall.create', { storeyId: e.up, typeId, path })[0] ?? '';
    });
    const [roomId = ''] = e.call<string[]>('room.create', { storeyId: e.up, point: vec(5000, 2500) });
    const strop = e.slab(vec(-1000, -1000), vec(6000, 3000), { topOffset: -150 });
    const floorType = Object.values(e.model().slabTypes).find((t) => t.slabFunction === 'floor')?.id;
    const [floor = ''] = e.call<string[]>('slab.create', { storeyId: e.up, typeId: floorType, roomId });
    const stairId = e.preset('straight');
    const hosts = () => stairHoles(e.model(), stairId).map((h) => [...h.hostIds].sort());
    expect(hosts()).toEqual([[strop, floor].sort()]);
    const slabIds = [strop, floor];
    e.call(name, { wallIds, roomIds: [roomId], slabIds, stairIds: [stairId], ...params });
    expect(hosts()).toEqual([[strop, floor].sort()]);
  });
});

describe('revize 2026-12-24 RD-96: díl schodiště mimo strop', () => {
  it('RD-96: křížící se díly nevytvoří otvor, který neleží v žádné desce', () => {
    const e = house();
    e.slab(vec(0, 0), vec(14000, 6000));
    const flight = (left: [number, number][], right: [number, number][]) => ({
      kind: 'flight',
      left: left.map(([x, y]) => vec(x, y)),
      right: right.map(([x, y]) => vec(x, y)),
    });
    // prettier-ignore
    const landing = [vec(3500, 10300), vec(4525, 5150), vec(4400, 6951), vec(3499, 6950)];
    e.call('stair.create', {
      storeyId: Object.values(e.model().storeys).sort((a, b) => a.elevation - b.elevation)[0]!.id,
      footprint: [
        flight(
          [
            [6650, 5150],
            [4400, 5150],
          ],
          [
            [6650, 6050],
            [4400, 6050],
          ],
        ),
        { kind: 'landing', outline: landing },
        flight(
          [
            [4400, 6950],
            [6651, 6950],
          ],
          [
            [4401, 6050],
            [6649, 6050],
          ],
        ),
      ],
    });
    const holes = Object.values(e.model().slabOpenings);
    expect(holes.length).toBeGreaterThan(0);
    expect(holes.filter((o) => !o.hostIds.length)).toEqual([]);
  });
});

describe('revize novinek 2026-12-29: kóta otvoru, který schodiště změnilo', () => {
  it('zrcadlení schodiště zpod části stropu smaže kótu zaniklé hrany a řekne to', () => {
    const { editor } = houseEditor();
    const before = Object.keys(editor.model.dimensions).length;
    const r = editor.execute('selection.transform', {
      stairIds: Object.keys(editor.model.stairs),
      mirror: { a: vec(3000, 0), b: vec(3000, 1000) },
    });
    expect(r.ok).toBe(true);
    expect(Object.keys(editor.model.dimensions)).toHaveLength(before - 1);
    expect(JSON.stringify(r)).toContain('Kóta zanikla s hranou');
  });
});
