import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from './build.ts';
import { TILE_DRAWING_SCENE } from './scenes-vykres-obkladu.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: ukázka vykres-obkladu', () => {
  it('koupelna má výkres celé místnosti (4 stěny, dlažba) a výkres jen příčky se dveřmi', () => {
    const m = buildSample(TILE_DRAWING_SCENE, sequentialIds());
    const list = Object.values(m.roomElevations);
    expect(list.map((e) => e.face === null)).toEqual([true, false]);
    const texts = (id: string) =>
      drawRoomElevation(m, id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    const all = texts(list[0]!.id);
    for (const t of ['Pohled A', 'Pohled B', 'Pohled C', 'Pohled D', 'Podlaha']) expect(all).toContain(t);
    expect(all).not.toContain('Strop – pohled nahoru (zrcadlově)');
    expect(texts(list[1]!.id).filter((t) => t.startsWith('Pohled '))).toHaveLength(1);
    expect(drawRoomElevation(m, list[0]!.id).skipped).toEqual([]);
  });
});
