// Posun, otočení, zrcadlení a kopie libovolných stěn najednou (základy 24, 25; revize 12-29): rohy i napojení T drží,
// pořadí výběru nerozhoduje a Zpět vrátí všechno. Půdorysy s příčkami, zkosenou stěnou, oblouky a uzly tří stěn.
import { describe, expect, it } from 'vitest';
import { carrierOf, dist, distanceToCarrier, endPoint, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allWalls, connectionsOf, getWall, sidesFor, typeToEnd } from './queries.ts';

/** Opakovatelná náhoda. */
function random(seed: number) {
  let s = seed;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return {
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)] as T,
    some: <T>(list: readonly T[]) => {
      const order = list.map((x) => [next(), x] as const).sort(([a], [b]) => a - b);
      return order.slice(0, 1 + Math.floor(next() * list.length)).map(([, x]) => x);
    },
  };
}

type Line = readonly [x0: number, y0: number, x1: number, y1: number, bulge?: number];
/** Obvod (pravá stěna zkosená, horní oblouk), příčky v T, uzel tří stěn a kříž příček. */
const HOUSE: readonly Line[] = [
  [0, 0, 10000, 0],
  [10000, 0, 10800, 8000],
  [10800, 8000, 0, 8000, 0.15],
  [0, 8000, 0, 0],
  [4000, 0, 4000, 5000],
  [4000, 5000, 0, 5000],
  [4000, 5000, 10500, 5000],
  [7000, 0, 7000, 5000],
  [4000, 3000, 7000, 3000],
];
/** Uzel tří šikmých stěn a půlkruh, jehož oba konce drží jedna stěna. */
const STAR: readonly Line[] = [
  [0, 0, 2000, 3000],
  [2000, 3000, 6000, 3500],
  [2000, 3000, 500, 7000],
  [6000, 3500, 9000, 3500, 0.5],
  [15000, 0, 21000, 0],
  [21000, 0, 15000, 0, 1],
  [18000, 0, 18000, 3000],
];

function build(lines: readonly Line[]): Fixture {
  const f = fixture();
  for (const [x0, y0, x1, y1, bulge] of lines) {
    const ends = { start: { x: x0, y: y0 }, end: { x: x1, y: y1 } };
    const path = bulge ? { kind: 'arc', ...ends, bulge } : { kind: 'line', ...ends };
    f.run('wall.create', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), path, autoConnect: true });
  }
  return f;
}

/** Napojení, která se rozešla: konec není na konci (roh) nebo na čáře (T) druhé stěny. */
const torn = (m: Model): string[] =>
  allWalls(m).flatMap((w) =>
    connectionsOf(m, w.id).flatMap((c) => {
      const { own, other } = sidesFor(c, w.id);
      const [end, otherEnd] = [typeToEnd(own.at), typeToEnd(other.at)];
      if (!end) return [];
      const [p, o] = [endPoint(w.path, end), getWall(m, other.wallId).path];
      const gap = otherEnd ? dist(p, endPoint(o, otherEnd)) : distanceToCarrier(p, carrierOf(o));
      return gap > 1 ? [`${w.id} ${end} – ${other.wallId}: ${Math.round(gap)} mm`] : [];
    }),
  );
const links = (m: Model) => Object.values(m.relations).filter((r) => r.kind === 'wall-connection').length;
const paths = (m: Model) => allWalls(m).map((w) => [w.id, w.path]);

const VECTORS: readonly Vec2[] = [
  { x: 500, y: 0 },
  { x: 0, y: -400 },
  { x: 300, y: 500 },
  { x: -900, y: 250 },
];
type Change = readonly [command: string, params: (v: Vec2) => Record<string, unknown>];
const CHANGES: readonly Change[] = [
  ['wall.move', (vector) => ({ vector })],
  ['selection.move', (vector) => ({ vector })],
  ['wall.rotate', () => ({ center: { x: 5000, y: 4000 }, angleDeg: 3 })],
  ['selection.transform', () => ({ rotate: { center: { x: 2000, y: 1000 }, angleDeg: -4 } })],
];

describe.each([
  ['dům', HOUSE],
  ['šikmý uzel a půlkruh', STAR],
])('základy 24 a 25: změna libovolných stěn najednou – %s', (_name, lines) => {
  const base = build(lines);
  const ids = allWalls(base.model).map((w) => w.id);
  const start = base.model;

  /** Zpět; stěna mezi dvěma stojícími se podél své osy neposune a krok Zpět nemá. */
  const back = () => {
    if (JSON.stringify(paths(base.model)) !== JSON.stringify(paths(start))) base.editor.undo();
  };

  it('výchozí půdorys je celý napojený', () => {
    expect(links(start)).toBeGreaterThanOrEqual(lines.length - 1);
    expect(torn(start)).toEqual([]);
  });

  it.each(CHANGES)('%s: rohy drží, pořadí výběru nerozhoduje, Zpět vrátí všechno', (command, params) => {
    const r = random(20261229);
    for (let i = 0; i < 60; i++) {
      const wallIds: Id[] = i < ids.length ? [ids[i] as Id] : r.some(ids);
      const p = params(r.pick(VECTORS));
      base.run(command, { wallIds, ...p });
      const now = base.model;
      const what = `${command} ${JSON.stringify(p)} ${wallIds.join()}`;
      expect(torn(now), what).toEqual([]);
      expect(links(now), what).toBe(links(start));
      back();
      expect(paths(base.model), what).toEqual(paths(start));
      base.run(command, { wallIds: [...wallIds].reverse(), ...p });
      expect(paths(base.model), what).toEqual(paths(now));
      back();
    }
  });

  it('zrcadlení celku a kopie části: rohy drží v originálu i v kopii', () => {
    const r = random(7);
    const axis = { a: { x: 12000, y: 0 }, b: { x: 12000, y: 1000 } };
    base.run('selection.transform', { wallIds: ids, mirror: axis });
    expect(torn(base.model)).toEqual([]);
    base.editor.undo();
    for (let i = 0; i < 20; i++) {
      base.run('selection.copy', { wallIds: r.some(ids), vector: { x: 0, y: 40000 } });
      expect(torn(base.model)).toEqual([]);
      const old = new Set(ids);
      expect(paths(base.model).filter(([id]) => old.has(id as Id))).toEqual(paths(start));
      base.editor.undo();
    }
  });
});
