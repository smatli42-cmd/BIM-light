import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka zpet-znovu (kolo 4 oprav z revize)', () => {
  it('revize 60-1 / 04-1 / 62-1: scéna má tři příčky k hromadné změně, skupinu k úpravě a okno ve spodní stěně', () => {
    const sample = findSample('zpet-znovu');
    expect(sample).toBeDefined();
    const m = buildSample(sample!, sequentialIds());
    const walls = allWalls(m);
    expect(walls).toHaveLength(9);
    const group = Object.values(m.groups)[0];
    expect(group?.memberIds).toHaveLength(2);
    expect(m.groupTypes[group!.typeId]?.name).toBe('Jádro');
    const opening = Object.values(m.openings)[0];
    const host = walls.find((w) => w.id === opening?.hostId);
    expect(host?.path.start.y).toBe(0);
    expect(host?.path.end.y).toBe(0);
  });
});
