// Dělení ploch D3 – nálezy kontroly rozdílu 2026-12-14: počátek spárořezu dílu podlahy, výpis povrchových
// úprav (díl podlahy není „jen některé stěny“), díly přes celou podlahu bez prázdné plochy zbytku.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { vec } from '../../geometry/index.ts';
import { elevationOrigins, originParams } from '../../room-elevation/origins.ts';
import { roomFinishCells } from '../../schedule/room-finish-fields.ts';
import { fixture } from '../../testing/fixture.ts';

const MOSAIC = 'cov-tiling-300x600';

function setup() {
  const f = fixture();
  f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points: [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)],
    closed: true,
    referenceLine: 'face',
    side: 'right',
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  f.run('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
  const floor = { roomId, surface: 'floor' };
  f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 1000, from: 'end' });
  f.run('covering.setPart', { ...floor, partId: 'p2', typeId: MOSAIC });
  const room = () => f.model.rooms[roomId]!;
  return { f, roomId, room };
}

describe('kontrola rozdílu D3 2026-12-14', () => {
  it('navrh-deleni-ploch D3-5: počátek spárořezu dílu podlahy jde nastavit (příkaz i tah křížku)', () => {
    const { f, roomId, room } = setup();
    f.run('covering.setOrigin', { roomId, place: 'floor', region: 'p2', offset: { x: 100, y: 0 } });
    expect(room().coverings?.tileOrigins?.['floor#p2']).toEqual({ x: 100, y: 0 });
    const [id = ''] = f.run('roomElevation.create', { roomId });
    const o = elevationOrigins(f.model, id).find((x) => x.key === 'floor#p1')!;
    f.run('covering.setOrigin', originParams(o, { x: 50, y: 0 }));
    expect(room().coverings?.tileOrigins?.['floor#p1']).toBeDefined();
  });

  it('navrh-deleni-ploch D3-2: typ dílu podlahy není ve výpisu úprav jako „jen některé stěny“', () => {
    const { f, room } = setup();
    const name = f.model.coveringTypes[MOSAIC]!.name;
    expect(String(roomFinishCells(f.model, room())['wallZones'] ?? '')).not.toContain(name);
  });

  it('navrh-deleni-ploch D3-1: díly přes celou podlahu – žádná prázdná plocha zbytku, obvod zůstane', () => {
    const { f, room } = setup();
    const floors = roomSurfaces(f.model, room()).filter((s) => s.place === 'floor');
    expect(floors.every((s) => s.polygons.length > 0 && s.area > 0)).toBe(true);
    expect(floors.reduce((a, s) => a + s.length, 0)).toBeCloseTo(2 * (4000 + 3000), -1);
  });
});
