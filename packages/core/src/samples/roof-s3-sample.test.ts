import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { buildSample, findSample } from './index.ts';

const build = (key: string) => buildSample(findSample(key)!, sequentialIds());

describe('pokyn uživatele 2026-11-26: scéna Střechy S3 (stěny pod střechou, podkroví)', () => {
  it('střechy S3: podkroví – stěny připojené ke střeše, štíty vyšší než nadezdívka, plochy podle ČSN 73 4301', () => {
    const m = build('strechy-s3');
    const attached = allWalls(m).filter((w) => w.roofAttach);
    expect(attached).toHaveLength(7);
    const tops = attached.map((w) => wallHeight(m, w).top);
    expect(Math.max(...tops)).toBeGreaterThan(3500);
    const rooms = [...allRoomGeometry(m).values()];
    expect(rooms).toHaveLength(2);
    for (const g of rooms) {
      expect(g.state).toBe('ok');
      expect(g.attic?.lowArea).toBeGreaterThan(0);
      expect(g.area).toBeLessThan(g.floorArea);
    }
  });

  it('ukázkový dům: obvodové stěny 2.NP mají vršek ke střeše', () => {
    const m = build('dum');
    const upper = Object.values(m.storeys).find((s) => s.name === '2.NP');
    const outer = allWalls(m).filter((w) => w.storeyId === upper?.id && w.roofAttach);
    expect(outer.length).toBeGreaterThanOrEqual(4);
  });
});
