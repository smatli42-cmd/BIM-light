import { describe, expect, it } from 'vitest';
import { roomTiling } from '../covering/tiles.ts';
import { sequentialIds } from '../ids/index.ts';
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
});
