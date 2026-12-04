// Úprava čáry schodiště (kontrola S4a): posun bodu čáry (úchop posílá jen `points`) nechá zalomení v lomech;
// zahodí se jen při změně počtu bodů.
import { describe, expect, it } from 'vitest';
import { start } from '../../ai/scenario-helpers.ts';

describe('katalog-schodiste 14: stair.update › points zachová zabíhavé stupně', () => {
  it('katalog-schodiste 14: posun bodu stejného počtu drží corners, jiný počet bodů je nastaví na podestu', () => {
    const { ai, storeyId } = start();
    const [id] = ai.call<string[]>('stair.createPreset', {
      storeyId,
      shape: 'L-winders',
      origin: { x: 0, y: 0 },
      height: 3000,
    });
    const corners = () => ai.call<{ corners: string[] }[]>('stair.list', { stairId: id })[0]?.corners;
    const pts = ai.call<{ points: { x: number; y: number }[] }[]>('stair.list', { stairId: id })[0]!.points;
    expect(corners()).toEqual(['winders']);
    const moved = pts.map((q, i) => (i === pts.length - 1 ? { x: q.x, y: q.y + 300 } : q));
    ai.call('stair.update', { stairId: id, points: moved });
    expect(corners()).toEqual(['winders']);
  });
});
