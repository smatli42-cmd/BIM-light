// Posun každé stěny, dvojice a trojice stěn (základy 24, 25; revize 12-29): žádný roh ani napojení T se nerozejde a výběr
// v opačném pořadí dá totéž. Dům o dvou podlažích, různé tloušťky, zkosená stěna, oblouk, příčky v T a uzel tří stěn.
import { describe, expect, it } from 'vitest';
import { transformWalls } from '../commands/wall/move.ts';
import { carrierOf, dist, distanceToCarrier, endPoint, translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { allConnections, allWalls, getWall, sidesFor, typeToEnd } from './queries.ts';

type Line = readonly [type: string, x0: number, y0: number, x1: number, y1: number, bulge?: number];
const FLOOR: readonly Line[] = [
  ['Obvodová zateplená 465', 0, 0, 10000, 0],
  ['Zdivo 300', 10000, 0, 10800, 8000],
  ['Obvodová zateplená 465', 10800, 8000, 0, 8000, 0.15],
  ['Obvodová zateplená 465', 0, 8000, 0, 0],
  ['Příčka 125', 4000, 0, 4000, 5000],
  ['Příčka 125', 4000, 5000, 0, 5000],
  ['Zdivo 300', 4000, 5000, 10500, 5000],
  ['Příčka 125', 7000, 0, 7000, 5000],
];

function house() {
  const f = fixture();
  const [upper = ''] = f.run('storey.create', { name: 'Patro', elevation: 3000, height: 2800 });
  for (const storeyId of [f.storeyId, upper])
    for (const [type, x0, y0, x1, y1, bulge] of FLOOR) {
      const ends = { start: { x: x0, y: y0 }, end: { x: x1, y: y1 } };
      const path = bulge ? { kind: 'arc', ...ends, bulge } : { kind: 'line', ...ends };
      f.run('wall.create', { storeyId, typeId: f.type(type), path, autoConnect: true });
    }
  return f;
}

/** Největší rozestup napojených konců (roh: konec – konec, T: konec – čára druhé stěny). */
const gap = (m: Model) =>
  Math.max(
    ...allConnections(m).map((c) => {
      const { own, other } = sidesFor(c, c.relating.wallId);
      const [a, b] = [getWall(m, own.wallId).path, getWall(m, other.wallId).path];
      const [ea, eb] = [typeToEnd(own.at), typeToEnd(other.at)];
      if (ea && eb) return dist(endPoint(a, ea), endPoint(b, eb));
      if (ea) return distanceToCarrier(endPoint(a, ea), carrierOf(b));
      return eb ? distanceToCarrier(endPoint(b, eb), carrierOf(a)) : 0;
    }),
  );
const paths = (m: Model) => JSON.stringify(allWalls(m).map((w) => [w.id, w.path]));

/** Všechny výběry jedné až tří stěn. */
const picks = (ids: readonly Id[]): Id[][] =>
  ids.flatMap((a, i) => [
    [a],
    ...ids.slice(i + 1).flatMap((b, j) => [[a, b], ...ids.slice(i + j + 2).map((c) => [a, b, c])]),
  ]);

const VECTORS: readonly (readonly [string, Vec2])[] = [
  ['podél osy x', { x: 500, y: 0 }],
  ['podél osy y', { x: 0, y: -400 }],
  ['šikmo', { x: 300, y: 350 }],
];

describe('základy 24 a 25: posun dvojic a trojic stěn', () => {
  const f = house();
  const start = f.model;
  const ids = allWalls(start).map((w) => w.id);
  const all = picks(ids);

  it.each(VECTORS)('základy 24 a 25: %s drží rohy i napojení T a pořadí výběru nerozhoduje', (_n, vector) => {
    expect(gap(start)).toBeLessThan(0.01);
    expect(all).toHaveLength(16 + 120 + 560);
    const move = (wallIds: Id[]) => transformWalls(start, wallIds, (p) => translatePath(p, vector));
    for (const wallIds of all) {
      const now = move(wallIds);
      expect(gap(now), wallIds.join()).toBeLessThan(1);
      expect(allConnections(now).length).toBe(allConnections(start).length);
      expect(paths(move([...wallIds].reverse())), wallIds.join()).toBe(paths(now));
    }
  });

  it('základy 24 a 25: odsazení a přepsaná kóta (wall.offset) drží rohy u každé stěny a Zpět vrátí dům', () => {
    for (const wallId of ids)
      for (const distance of [350, -350]) {
        f.run('wall.offset', { wallId, distance });
        expect(gap(f.model), `${wallId} ${distance}`).toBeLessThan(1);
        f.editor.undo();
        expect(paths(f.model)).toBe(paths(start));
      }
  });
});
