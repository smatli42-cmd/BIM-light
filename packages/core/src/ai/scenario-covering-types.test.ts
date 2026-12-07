// AI scénář typů úprav povrchů (prvky stavby 9, základy 6, 15, 21): knihovna, načtení, nový typ s vazbou
// a natočením, přejmenování, smazání používaného typu s náhradou – jen JSON voláními, stejně jako okno typů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  name: string;
  kind: string;
  tile: { width: number; bond?: string; rotation?: number } | null;
  used: number;
  source: string | null;
}
interface LibRow {
  key: string;
  kind: string;
  inProject: boolean;
}

describe('AI scénář: typy úprav povrchů', () => {
  it('rozhodnuti-prvky-stavby / 9: knihovna, nový obklad na půl pod 45°, kazetový podhled, smazání s náhradou', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const lib = c.ai.call<LibRow[]>('coveringType.library');
    expect(lib.filter((l) => l.kind === 'ceiling').map((l) => l.key)).toContain('cov-ceiling-grid-600');
    expect(lib.every((l) => l.inProject)).toBe(true);
    const types = () => c.ai.call<TypeRow[]>('coveringType.list');
    const grid = must(types().find((t) => t.source === 'cov-ceiling-grid-600'));
    expect(grid.tile?.width).toBe(600);

    const [tile] = c.ai.call<string[]>('coveringType.create', {
      name: 'Obklad metro',
      kind: 'tiling',
      tile: { width: 200, height: 100, joint: 2, bond: 'half', rotation: 45 },
    });
    c.ai.call('coveringType.update', { typeId: tile, name: 'Obklad metro bílý' });
    c.ai.call('covering.setZones', { roomId, zones: [{ typeId: tile, top: null }] });
    c.ai.call('covering.assign', { roomId, place: 'ceiling', typeId: grid.id });
    const metro = must(types().find((t) => t.id === tile));
    expect([metro.name, metro.used, metro.tile?.bond, metro.tile?.rotation]).toEqual([
      'Obklad metro bílý',
      1,
      'half',
      45,
    ]);

    c.ai.call('coveringType.delete', { typeId: 'cov-skim-grey' });
    const [skim] = c.ai.call<string[]>('coveringType.load', { key: 'cov-skim-grey' });
    expect(must(types().find((t) => t.id === skim)).kind).toBe('skim');
    const r = c.ai.raw('coveringType.delete', { typeId: tile });
    expect(r.ok).toBe(false);
    c.ai.call('coveringType.delete', { typeId: tile, replacementId: 'cov-tiling-300x600' });
    expect(must(types().find((t) => t.id === 'cov-tiling-300x600')).used).toBe(1);
  });

  it('rozhodnuti-prvky-stavby / 9: vazba na půl a dlažba pod 45° – spáry a počty dlaždic z dotazů', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const [wall] = c.ai.call<string[]>('coveringType.create', {
      name: 'Obklad na půl',
      kind: 'tiling',
      tile: { width: 300, height: 150, joint: 0, bond: 'half' },
    });
    const [floor] = c.ai.call<string[]>('coveringType.create', {
      name: 'Dlažba úhlopříčně',
      kind: 'floor-tiles',
      tile: { width: 400, height: 400, joint: 0, align: 'axis', rotation: 45 },
    });
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: wall, top: 1500 },
        { typeId: null, top: null },
      ],
    });
    c.ai.call('covering.assign', { roomId, place: 'floor', typeId: floor });
    type Seg = { a: { x: number; y: number }; b: { x: number; y: number } };
    const joints = c.ai.call<{ place: string; segments: Seg[] }[]>('covering.joints', { roomId });
    const walls = joints.filter((j) => j.place === 'wall').flatMap((j) => j.segments);
    const vertical = walls.filter((s) => s.a.x === s.b.x);
    expect(vertical.every((s) => Math.abs(s.b.y - s.a.y) <= 150.1)).toBe(true);
    const diag = joints.find((j) => j.place === 'floor')!.segments;
    expect(diag.every((s) => Math.abs(Math.abs(s.b.x - s.a.x) - Math.abs(s.b.y - s.a.y)) < 0.3)).toBe(true);
    const tiles = c.ai.call<{ types: { typeId: string; total: number }[] }[]>('covering.tiles', { roomId });
    const before = must(tiles[0]?.types.find((t) => t.typeId === floor)).total;
    c.ai.call('coveringType.update', { typeId: floor, tile: { rotation: 0 } });
    const after = c.ai.call<{ types: { typeId: string; total: number }[] }[]>('covering.tiles', { roomId });
    expect(must(after[0]?.types.find((t) => t.typeId === floor)).total).toBeLessThan(before);
  });

  it('rozhodnuti-prvky-stavby / 9: ostění okna navázané na stěnu a spáry přes roh (covering.setTileWrap)', () => {
    const c = start();
    const [left] = room(c);
    c.ai.call('opening.create', { wallId: left, offset: 1000, width: 1000, height: 1200, sill: 900 });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const [wall] = c.ai.call<string[]>('coveringType.create', {
      name: 'Obklad 200',
      kind: 'tiling',
      tile: { width: 200, height: 200, joint: 0 },
    });
    c.ai.call('covering.setZones', { roomId, zones: [{ typeId: wall, top: null }] });
    c.ai.call('covering.setTileWrap', { roomId, wrap: true });
    expect(c.ai.call<{ tileWrap: boolean }>('covering.room', { roomId }).tileWrap).toBe(true);
    type Surf = { place: string; jambPart?: string; originKey: string | null };
    const tiles = c.ai.call<{ surfaces: Surf[] }[]>('covering.tiles', { roomId });
    const surfaces = must(tiles[0]).surfaces;
    expect(new Set(surfaces.filter((x) => x.place === 'wall').map((x) => x.originKey)).size).toBe(1);
    const jambs = surfaces.filter((x) => x.place === 'jamb');
    expect(jambs.map((x) => x.jambPart).sort()).toEqual(['head', 'left', 'right', 'sill']);
    expect(jambs.every((x) => x.originKey === null)).toBe(true);
  });

  it('rozhodnuti-prvky-stavby / 9: kazetový podhled 600×1200 – rastr na stropě a počty kazet', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.assign', { roomId, place: 'ceiling', typeId: 'cov-ceiling-grid-1200' });
    const joints = c.ai.call<{ place: string; segments: unknown[] }[]>('covering.joints', { roomId });
    expect(must(joints.find((j) => j.place === 'ceiling')).segments.length).toBeGreaterThan(5);
    const tiles = c.ai.call<{ types: { typeId: string; whole: number; total: number }[] }[]>(
      'covering.tiles',
      {
        roomId,
        wastePercent: 0,
      },
    );
    const grid = must(must(tiles[0]).types.find((t) => t.typeId === 'cov-ceiling-grid-1200'));
    // Místnost 6000 × 4000: 10 × 3,33 rastrů 600 × 1200 → aspoň 20 celých kazet.
    expect(grid.whole).toBeGreaterThanOrEqual(20);
    c.ai.call('coveringType.update', { typeId: 'cov-ceiling-grid-1200', tile: null });
    const after = c.ai.call<{ place: string }[]>('covering.joints', { roomId });
    expect(after.some((j) => j.place === 'ceiling')).toBe(false);
  });
});
