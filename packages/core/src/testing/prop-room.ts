// Pomocníci testů vlastností geometrie (průzkum postupu 4.6, fast-check): náhodně natočená a velká místnost
// ze stěn napojených v rozích (wall.chain, referenční čára osa) a měření v ní. Jen pro testy.
import fc from 'fast-check';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from './fixture.ts';

/** Vstup místnosti: natočení (°), rozměry os (mm), počátek. */
export interface RoomInput {
  readonly angle: number;
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oy: number;
}

/** Náhodná místnost: libovolné natočení (i necelé stupně), 2–12 m, kdekoli v okolí počátku. */
export const roomArb: fc.Arbitrary<RoomInput> = fc.record({
  angle: fc.double({ min: 0, max: 360, noNaN: true }),
  w: fc.integer({ min: 2000, max: 12000 }),
  h: fc.integer({ min: 2000, max: 12000 }),
  ox: fc.integer({ min: -20000, max: 20000 }),
  oy: fc.integer({ min: -20000, max: 20000 }),
});

export const dirOf = (angleDeg: number): Vec2 => {
  const a = (angleDeg * Math.PI) / 180;
  return vec(Math.cos(a), Math.sin(a));
};

/** Rohy proti směru hodin: u = směr první stěny, n = dovnitř (vlevo). */
export function corners(r: RoomInput): Vec2[] {
  const u = dirOf(r.angle);
  const n = vec(-u.y, u.x);
  const at = (a: number, b: number) => vec(r.ox + a * u.x + b * n.x, r.oy + a * u.y + b * n.y);
  return [at(0, 0), at(r.w, 0), at(r.w, r.h), at(0, r.h)];
}

export interface PropRoom {
  readonly f: Fixture;
  /** Stěny po obvodu: 0 = p0→p1, 1 = p1→p2, 2 = p2→p3, 3 = p3→p0. */
  readonly walls: readonly Id[];
  readonly u: Vec2;
  readonly n: Vec2;
}

/** Místnost Zdivo 300 po ose, rohy napojené (ATEND–ATSTART). */
export function propRoom(r: RoomInput): PropRoom {
  const f = fixture();
  const walls = f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points: corners(r),
    closed: true,
    referenceLine: 'axis',
  });
  const u = dirOf(r.angle);
  return { f, walls, u, n: vec(-u.y, u.x) };
}

/** Kolmá vzdálenost bodu od přímky a–b (mm). */
export function lineDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.hypot(dx, dy);
}

/** Jednotkový směr úsečky. */
export function unit(a: Vec2, b: Vec2): Vec2 {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return vec((b.x - a.x) / l, (b.y - a.y) / l);
}

/** Plocha mnohoúhelníku (mm², bez znaménka). */
export function polygonArea(pts: readonly Vec2[]): number {
  let s = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length] ?? a;
    s += a.x * b.y - b.x * a.y;
  });
  return Math.abs(s) / 2;
}

/** Vstupní body přímých stěn (rohy os v pořadí stěn). */
export function wallStarts(p: PropRoom): Vec2[] {
  return p.walls.map((id) => {
    const path = p.f.wall(id).path;
    if (path.kind !== 'line') throw new Error('čekána přímá stěna');
    return path.start;
  });
}
