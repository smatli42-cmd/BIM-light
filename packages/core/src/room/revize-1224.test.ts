// Nálezy revize 2026-12-24 u místností (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { roomFloorShape } from './floor.ts';
import { allRoomGeometry } from './queries.ts';

describe('RV-60', () => {
  const roofAt = (f: ReturnType<typeof fixture>, a: [number, number], b: [number, number], extra = {}) =>
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(...a), b: vec(...b) },
      shape: 'gable',
      slope: 45,
      overhang: 0,
      refOffset: 1500,
      ...extra,
    });
  const area = (f: ReturnType<typeof fixture>, id: string) => {
    const g = allRoomGeometry(f.model, f.storeyId).get(id)!;

    return g;
  };
  it('revize 12-24 RV-60: křížící se sedlové střechy: započítaná plocha není větší než podlaha', () => {
    const f = fixture();
    room(f, 8000, 6000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    area(f, r!);
    roofAt(f, [0, 0], [8000, 6000]);
    area(f, r!);
    roofAt(f, [2000, -2000], [6000, 8000]);
    const g = area(f, r!);
    expect(g.area).toBeLessThanOrEqual(g.floorArea + 1);
  });
  it('revize 12-24 RV-60: střecha nižšího přístavku pod podlahou místnosti neubere plochu', () => {
    const f = fixture();
    room(f, 8000, 6000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const a = area(f, r!).area;
    roofAt(f, [6000, 0], [12000, 6000], { refOffset: -4000 });
    expect(area(f, r!).area).toBeCloseTo(a, -2);
  });
});

describe('RV-62', () => {
  const scene = () => {
    const f = fixture();
    const w = room(f, 4000, 3000);
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const t = Object.values(f.model.coveringTypes);
    const paint = t.find((x) => x.kind === 'paint')!.id;
    const tile = t.find((x) => x.kind === 'tiling')!.id;
    f.run('covering.assign', { roomId: r, place: 'walls', typeId: paint });
    f.run('covering.assign', { roomId: r, place: 'walls', typeId: tile, wallId: w[0], side: 'ref' });
    return { f, w, r: r!, tile };
  };
  it('revize 12-24 RV-62: zrcadlená kopie místnosti se stěnami si nechá obklad jedné stěny', () => {
    const { f, w, r, tile } = scene();
    const tiled = (id: string) =>
      roomSurfaces(f.model, f.model.rooms[id]!)
        .filter((s) => s.typeId === tile)
        .reduce((a, s) => a + s.area, 0) / 1e6;
    const before = tiled(r);
    const created = f.run('selection.transform', {
      wallIds: w,
      roomIds: [r],
      mirror: { a: vec(6000, 0), b: vec(6000, 1000) },
      copy: true,
    });
    const copy = created.find((id) => f.model.rooms[id])!;
    expect(before).toBeGreaterThan(5);
    expect(tiled(copy)).toBeCloseTo(before, 2);
  });
});

describe('RV-67', () => {
  const scene = (height: Record<string, unknown>) => {
    const f = fixture();
    const c = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
    const w = c.map((a, i) => f.line(a, c[(i + 1) % 4]!, { height }));
    return { f, w };
  };
  const info = (f: ReturnType<typeof fixture>, storeyId: string, id: string) => {
    const g = allRoomGeometry(f.model, storeyId).get(id)!;
    return {
      area: g.area / 1e6,
      floor: roomFloorShape(f.model, f.model.rooms[id]!, g).area / 1e6,
      state: g.state,
    };
  };
  it('revize 12-24 RV-67: stěna s patou 150 pod podlahou: pod dveřmi vede podlaha', () => {
    const st = fixture().storeyId;
    const { f, w } = scene({ baseStoreyId: st, baseOffset: -150, top: { kind: 'height', value: 3000 } });
    f.run('opening.create', { wallId: w[0], offset: 1000, width: 900, height: 2000, sill: 0 });
    const [r] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const x = info(f, f.storeyId, r!);
    expect(x.floor - x.area).toBeCloseTo(0.135, 2); // polovina ostění 0,9 × 0,15; vyjde 0
  });
});

describe('RV-67', () => {
  const scene = (height: Record<string, unknown>) => {
    const f = fixture();
    const c = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
    const w = c.map((a, i) =>
      f.line(a, c[(i + 1) % 4]!, { height, typeId: f.type('Obvodová zateplená 465') }),
    );
    return { f, w };
  };
  const info = (f: ReturnType<typeof fixture>, storeyId: string, id: string) => {
    const g = allRoomGeometry(f.model, storeyId).get(id)!;
    return {
      area: g.area / 1e6,
      floor: roomFloorShape(f.model, f.model.rooms[id]!, g).area / 1e6,
      state: g.state,
    };
  };
  it('revize 12-24 RV-67: dveře v 1.NP nepřidají podlahu místnosti 2.NP nad nimi', () => {
    const st = fixture().storeyId;
    const { f, w } = scene({ baseStoreyId: st, baseOffset: 0, top: { kind: 'height', value: 6000 } });
    const up =
      Object.values(f.model.storeys).find((s) => s.id !== f.storeyId)?.id ??
      f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0]!;
    f.run('opening.create', { wallId: w[0], offset: 1000, width: 900, height: 2000, sill: 0 });
    f.run('opening.create', {
      wallId: w[1],
      offset: 1000,
      width: 1000,
      height: 2100,
      sill: 0,
      kind: 'niche',
      depth: 300,
      side: 'opp',
    });
    const [r] = f.run('room.create', { storeyId: up, point: vec(2000, 1500) });
    f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const plain = info(f, up, r!);
    expect.soft(plain.floor - plain.area).toBeCloseTo(0, 3);
    f.run('selection.delete', { openingIds: Object.keys(f.model.openings) });
    expect(plain.area).toBeCloseTo(info(f, up, r!).area, 3);
  });
});

it('revize 12-24 RV-67: dveře zvednuté na podlahu ve stěně s nižší patou hlásí podlahu v otvoru', () => {
  const f = fixture();
  const height = { baseStoreyId: f.storeyId, baseOffset: -150, top: { kind: 'height', value: 3000 } };
  const w = f.line(vec(0, 0), vec(4000, 0), { height });
  f.run('opening.create', { wallId: w, offset: 1000, width: 900, height: 2000, sill: 0 });
  expect(f.editor.query('opening.list', {})).toMatchObject({ ok: true, data: [{ floorSplit: 'split' }] });
});
