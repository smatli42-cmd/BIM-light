// Šikminy v okolí podhledu pro AI (podhledy P11): popis místnosti v podkroví neřekne jen jednu výšku stropu.
import { describe, expect, it } from 'vitest';
import { CEILING_GUIDE } from '../ai-session/ceiling-guide.ts';
import { fixture, room } from '../testing/fixture.ts';
import type { RoomSlope } from './room-slopes.ts';

const T = 'navrh-podhledy P11 (souhra náhledů)';
const TAN40 = Math.tan((40 * Math.PI) / 180);

/** Pokoj 10 × 6 m; se střechou 40°, jejíž okap je 1 m nad podlahou. */
function slopes(roof: boolean): RoomSlope[] | null {
  const f = fixture();
  room(f, 10000, 6000);
  if (roof)
    f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 40, refOffset: 1000 },
      rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
    });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: { x: 5000, y: 3000 } });
  const q = f.editor.query('ceiling.context', { roomId });
  if (!q.ok) throw new Error(q.error.message);
  return (q.data as { slopes: RoomSlope[] | null }).slopes;
}

describe(`${T}: šikminy v ceiling.context`, () => {
  it(`${T}: podkroví má sklon, nejnižší a nejvyšší bod a polohu každé šikminy`, () => {
    const all = slopes(true);
    const tilted = (all ?? []).filter((s) => s.angle > 0);
    expect(tilted).toHaveLength(2);
    for (const s of tilted) {
      expect(s).toMatchObject({ angle: 40, width: 10000 });
      expect(s.low).toBeLessThan(1300);
      expect(s.high - s.low).toBeCloseTo(s.depth * TAN40, -1);
    }
    expect(tilted.map((s) => s.center.y < 3000).sort()).toEqual([false, true]);
  });

  it(`${T}: běžná místnost má slopes null a návod AI říká, co s nimi`, () => {
    expect(slopes(false)).toBeNull();
    expect(CEILING_GUIDE).toContain('slopes');
  });
});
