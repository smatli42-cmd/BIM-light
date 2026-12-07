import { describe, expect, it } from 'vitest';
import { roomTiling } from '../covering/tiles.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from './build.ts';
import { COVERING_TYPES_SCENE } from './scenes-povrchy-typy.ts';

describe('rozhodnuti-prvky-stavby / 9: ukázka povrchy-typy', () => {
  it('koupelna má dlažbu pod 45°, obklad na půl a kazetový podhled se spárořezem', () => {
    const m = buildSample(COVERING_TYPES_SCENE, sequentialIds());
    const room = Object.values(m.rooms)[0]!;
    const tiles = roomTiling(m, room);
    const floor = tiles.find((t) => t.surface.place === 'floor')!;
    expect(floor.type.tile).toMatchObject({ rotation: 45 });
    expect(tiles.some((t) => t.type.tile?.bond === 'half')).toBe(true);
    const ceiling = tiles.find((t) => t.surface.place === 'ceiling')!;
    expect(ceiling.type.id).toBe('cov-ceiling-grid-600');
    expect(ceiling.layout.joints.length).toBeGreaterThan(4);
  });

  it('rozhodnuti-prvky-stavby / 9: výkres obkladu kreslí obklad na půl (svislé spáry po řadách) a podlahu pod 45°', () => {
    const m = buildSample(COVERING_TYPES_SCENE, sequentialIds());
    const id = Object.keys(m.roomElevations)[0]!;
    const d = drawRoomElevation(m, id);
    expect(d.skipped).toEqual([]);
    const texts = d.primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(texts).toContain('Strop – pohled nahoru (zrcadlově)');
    const joints = d.primitives.flatMap((p) =>
      p.kind === 'line' && p.source.role === 'spárořez' ? [p.points] : [],
    );
    const vertical = joints.filter(
      ([a, b]) => a && b && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) > 1e-6,
    );
    const diagonal = joints.filter(
      ([a, b]) =>
        a && b && Math.abs(Math.abs(a.x - b.x) - Math.abs(a.y - b.y)) < 1e-6 && Math.abs(a.x - b.x) > 1,
    );
    expect(diagonal.length).toBeGreaterThan(10);
    // Obklad 200×100 na půl: svislá spára je krátká (nejvýš výška jedné řady = 100 + 2 mm).
    const short = vertical.filter(([a, b]) => Math.abs(a!.y - b!.y) < 102.01);
    expect(short.length).toBeGreaterThan(vertical.length / 2);
  });
});
