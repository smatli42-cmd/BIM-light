import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';
import { layoutTile, roomTiling } from './tiles.ts';

describe('rozhodnuti-prvky-stavby / 9: kazetový podhled', () => {
  it('rozhodnuti-prvky-stavby / 9: rastr 600 = kazeta 576 + profil 24; 2400 × 1800 od rohu = 12 celých kazet', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(2400, 1800),
    });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1200, 900) });
    const typeId = 'cov-ceiling-grid-600';
    expect(layoutTile(f.model, f.model.coveringTypes[typeId]!)).toMatchObject({
      width: 576,
      height: 576,
      joint: 24,
    });
    f.run('coveringType.update', { typeId, align: 'corner' });
    f.run('covering.assign', { roomId, place: 'ceiling', typeId });
    const t = roomTiling(f.model, f.model.rooms[roomId!]!).find((x) => x.surface.place === 'ceiling')!;
    expect([t.layout.whole, t.layout.cut]).toEqual([12, 0]);
    const s = computeSchedule(f.model, f.model.schedules['schedule-tiles']!);
    const row = s.rows.find((r) => r.kind === 'item' && r.cells['type'] === 'Podhled kazetový 600×600')!;
    expect(row.cells).toMatchObject({ format: '600×600', whole: 12, cut: 0, total: 12 });
  });

  it('rozhodnuti-prvky-stavby / 9: na střed – symetrické okrajové kazety, počty včetně řezaných', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(3000, 2000),
    });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 1000) });
    f.run('covering.assign', { roomId, place: 'ceiling', typeId: 'cov-ceiling-grid-600' });
    const t = roomTiling(f.model, f.model.rooms[roomId!]!).find((x) => x.surface.place === 'ceiling')!;
    const ws = t.layout.pieces.filter((p) => p.row === 0).map((p) => Math.round(p.width));
    expect(ws[0]).toBe(ws[ws.length - 1]);
    expect(t.layout.whole + t.layout.cut).toBe(t.layout.pieces.length);
    expect(t.layout.cut).toBeGreaterThan(0);
  });
});
