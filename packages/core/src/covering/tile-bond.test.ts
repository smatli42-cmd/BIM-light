import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { rect, type PlanePolygon } from './polygon.ts';
import { nearestOrigin } from './tile-frame.ts';
import { tileLayout } from './tiling.ts';
import { roomTiling } from './tiles.ts';
import type { TileFormat } from './types.ts';
import { tileLookOf } from '../testing/tile-look.ts';

const area = (u: number, v: number): PlanePolygon[] => [{ outer: rect(0, 0, u, v), holes: [] }];
const tile = (p: Partial<TileFormat>): TileFormat => ({
  width: 300,
  height: 300,
  joint: 0,
  jointColor: '#888888',
  align: 'corner',
  ...p,
});
const widths = (l: ReturnType<typeof tileLayout>, row: number) =>
  l.pieces
    .filter((p) => p.row === row)
    .sort((a, b) => a.col - b.col)
    .map((p) => Math.round(p.width));

describe('rozhodnuti-prvky-stavby / 9: vazba a natočení spárořezu', () => {
  it('rozhodnuti-prvky-stavby / 9: na střih – svislé spáry průběžné přes celou plochu', () => {
    const l = tileLayout(area(1200, 600), tile({}), { x: 0, y: 0 });
    expect(widths(l, 1)).toEqual([300, 300, 300, 300]);
    expect(l.joints.filter((j) => j.a.x === j.b.x).every((j) => j.b.y - j.a.y === 600)).toBe(true);
  });

  it('rozhodnuti-prvky-stavby / 9: na půl – každá druhá řada posunutá o půl dlaždice, spáry po řadách', () => {
    const l = tileLayout(area(1200, 600), tile({ bond: 'half' }), { x: 0, y: 0 });
    expect(widths(l, 0)).toEqual([300, 300, 300, 300]);
    expect(widths(l, 1)).toEqual([150, 300, 300, 300, 150]);
    const vertical = l.joints.filter((j) => Math.abs(j.a.x - j.b.x) < 1e-9);
    expect(vertical.map((j) => j.a.x).sort((a, b) => a - b)).toEqual([150, 300, 450, 600, 750, 900, 1050]);
    expect(l.joints).toHaveLength(8);
  });

  it('rozhodnuti-prvky-stavby / 9: na třetinu – posun řad o třetinu formátu (0, 1/3, 2/3)', () => {
    const l = tileLayout(area(1200, 900), tile({ bond: 'third' }), { x: 0, y: 0 });
    expect(widths(l, 1)).toEqual([100, 300, 300, 300, 200]);
    expect(widths(l, 2)).toEqual([200, 300, 300, 300, 100]);
  });

  it('rozhodnuti-prvky-stavby / 9: natočení 45° – úhlopříčné spáry, kusy pokryjí plochu bez přesahu', () => {
    const l = tileLayout(area(1000, 1000), tile({ width: 100, height: 100, align: 'center', rotation: 45 }), {
      x: 0,
      y: 0,
    });
    expect(l.joints.length).toBeGreaterThan(10);
    for (const j of l.joints) expect(Math.abs(j.b.x - j.a.x)).toBeCloseTo(Math.abs(j.b.y - j.a.y), 6);
    expect(l.pieces.reduce((s, p) => s + p.area, 0)).toBeCloseTo(1e6, -1);
    expect(l.origin).toEqual({ x: 500, y: 500 });
    const straight = tileLayout(area(1000, 1000), tile({ width: 100, height: 100, align: 'center' }), {
      x: 0,
      y: 0,
    });
    expect(l.cut).toBeGreaterThan(straight.cut);
  });

  it('rozhodnuti-prvky-stavby / 9: rovnocenný počátek – posun o rozteč a o řadu s vazbou nemění vzor', () => {
    const t = tile({ bond: 'half', joint: 10 });
    const o = nearestOrigin({ x: -1000, y: -700 }, { x: 0, y: 0 }, t);
    const a = tileLayout(area(1200, 600), t, { x: 0, y: 0 }, { x: -1000, y: -700 });
    const b = tileLayout(area(1200, 600), t, { x: 0, y: 0 }, o);
    expect(Math.abs(o.x) <= 155 && Math.abs(o.y) <= 155).toBe(true);
    const key = (l: typeof a) => l.joints.map((j) => `${j.a.x.toFixed(3)},${j.a.y.toFixed(3)}`).sort();
    expect(key(b)).toEqual(key(a));
  });

  it('rozhodnuti-prvky-stavby / 9: dlažba pod 45° v půdorysu, ve výkazu dlaždic i v dotazu covering.joints', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(3000, 2000),
    });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 1000) });
    const [typeId] = f.run('coveringType.create', {
      name: 'Dlažba 45',
      kind: 'floor-tiles',
      appearanceId: tileLookOf(f, { width: 300, height: 300, joint: 3, rotation: 45 }),
      align: 'axis',
    });
    f.run('covering.assign', { roomId, place: 'floor', typeId });
    const floor = roomTiling(f.model, f.model.rooms[roomId!]!).find((t) => t.surface.place === 'floor')!;
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    const lines = drawView(f.model, f.viewId).primitives.filter(
      (p) => p.kind === 'line' && p.source.role === 'spárořez',
    );
    expect(lines).toHaveLength(floor.layout.joints.length);
    const diag = lines.every((p) => {
      const [a, b] = p.kind === 'line' ? p.points : [];
      return !!a && !!b && Math.abs(Math.abs(b.x - a.x) - Math.abs(b.y - a.y)) < 1e-6;
    });
    expect(diag).toBe(true);
    const q = f.editor.query('covering.tiles', { roomId });
    const counts = (q.ok ? q.data : []) as { types: { total: number }[] }[];
    expect(counts[0]!.types[0]!.total).toBe(floor.layout.whole + floor.layout.cut);
    const s = computeSchedule(f.model, f.model.schedules['schedule-tiles']!);
    const row = s.rows.find((r) => r.kind === 'item')!.cells;
    expect(row).toMatchObject({ type: 'Dlažba 45', total: floor.layout.whole + floor.layout.cut });
  });
});
