// Líc stěny jako pravítko povrchů (faces.ts): bod ↔ vzdálenost po líci sedí i na oblouku z obou stran (revize 12-29).
// Podle něj se řežou otvory z obkladu, kreslí značky pohledů a po sloučení stěn drží spárořez na místě.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roomShape } from '../room/shape.ts';
import { fixture } from '../testing/fixture.ts';
import { allWalls } from '../wall/queries.ts';
import { loopRuns } from './faces.ts';

/** Místnost 6 × 4 m, jižní stěna oblouková (vypouklá ven i dovnitř, kreslená oběma směry). */
function room(bulge: number, reverse: boolean) {
  const f = fixture();
  const [a, b] = [vec(0, 0), vec(6000, 0)];
  const [arc = ''] = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    path: reverse
      ? { kind: 'arc', start: b, end: a, bulge: -bulge }
      : { kind: 'arc', start: a, end: b, bulge },
  });
  f.line(vec(6000, 0), vec(6000, 4000));
  f.line(vec(6000, 4000), vec(0, 4000));
  f.line(vec(0, 4000), vec(0, 0));
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(3000, 3000) });
  const { outline } = roomShape(f.model, f.model.rooms[roomId]!);
  return { runs: loopRuns(f.model, allWalls(f.model), outline), arc };
}

describe('prvky stavby 9 / základ 23: líc stěny jako pravítko povrchů', () => {
  it.each([
    [0.3, false],
    [0.3, true],
    [-0.3, false],
    [-0.3, true],
  ])(
    'bod ve vzdálenosti u má na líci zase vzdálenost u (prohnutí %s, kreslená obráceně %s)',
    (bulge, rev) => {
      const { runs, arc } = room(bulge, rev);
      expect(runs.filter((r) => r.wallId === arc)).toHaveLength(1);
      for (const r of runs)
        for (const part of [0.1, 0.5, 0.9]) {
          const { point, dir } = r.at(r.length * part);
          expect(r.uOf(point), r.wallId).toBeCloseTo(r.length * part, 3);
          // Směr líce = kam se bod po líci posune.
          const next = r.at(r.length * part + 1).point;
          expect((next.x - point.x) * dir.x + (next.y - point.y) * dir.y).toBeCloseTo(1, 3);
          // Bod leží na líci: skoro na některé hraně obrysu místnosti.
          const near = r.points.slice(1).map((q, i) => {
            const p = r.points[i]!;
            const [dx, dy] = [q.x - p.x, q.y - p.y];
            return Math.abs(((point.x - p.x) * dy - (point.y - p.y) * dx) / Math.hypot(dx, dy));
          });
          expect(Math.min(...near)).toBeLessThan(5);
        }
    },
  );
});
