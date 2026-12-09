// Testy vlastností napojení stěn (průzkum postupu 4.6, krok 5; základ 24 a 25): pro libovolně natočenou
// a velkou místnost a libovolný posun stěny zůstanou uložená napojení ATSTART / ATEND / ATPATH, rohy se
// potkají a příčka T se prodlouží / zkrátí se stěnou. Chyby, které dřív našel uživatel očima (2026-12-09).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { lineDist, propRoom, roomArb, unit, wallStarts, type PropRoom } from '../testing/prop-room.ts';

const TOL = 1e-3;
const RUNS = { numRuns: 60 };

const path = (p: PropRoom, id: string) => {
  const w = p.f.wall(id).path;
  if (w.kind !== 'line') throw new Error('čekána přímá stěna');
  return w;
};
const relationCount = (p: PropRoom) => Object.keys(p.f.model.relations).length;
const close = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < TOL;

/** Rohy místnosti se potkávají: konec stěny i = začátek stěny i + 1. */
function cornersMeet(p: PropRoom) {
  for (let i = 0; i < 4; i++) {
    const a = path(p, p.walls[i]!).end;
    const b = path(p, p.walls[(i + 1) % 4]!).start;
    expect(close(a, b), `roh ${i}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`).toBe(true);
  }
}

/** Posun stěny o kus, který místnost nezavře (nejvýš polovina kratšího rozměru bez 300 mm). */
const offsetArb = fc.record({
  wall: fc.integer({ min: 0, max: 3 }),
  frac: fc.double({ min: -1, max: 1, noNaN: true }),
});

describe('průzkum postupu 4.6 / základ 24: napojení stěn drží při libovolném natočení a posunu', () => {
  it('základ 24: po odsazení libovolné stěny se rohy potkají, napojení zůstanou, protější stěna stojí', () => {
    fc.assert(
      fc.property(roomArb, offsetArb, (r, o) => {
        const p = propRoom(r);
        cornersMeet(p);
        const rel = relationCount(p);
        const opposite = p.walls[(o.wall + 2) % 4]!;
        const before = path(p, opposite);
        const dirs = p.walls.map((id) => unit(path(p, id).start, path(p, id).end));
        const d = o.frac * (Math.min(r.w, r.h) / 2 - 300);
        p.f.run('wall.offset', { wallId: p.walls[o.wall], distance: d });
        cornersMeet(p);
        expect(relationCount(p)).toBe(rel);
        expect(path(p, opposite)).toEqual(before);
        // Stěny jen mění délku, ne směr (základ 25: napojené se natáhnou).
        p.walls.forEach((id, i) => {
          const now = unit(path(p, id).start, path(p, id).end);
          expect(Math.abs(now.x * dirs[i]!.y - now.y * dirs[i]!.x)).toBeLessThan(1e-9);
        });
      }),
      RUNS,
    );
  });

  it('základ 24: příčka T (ATPATH na obou koncích) se s posunutou stěnou prodlouží / zkrátí a zůstane na ní', () => {
    const partArb = fc.record({
      t: fc.double({ min: 0.2, max: 0.8, noNaN: true }),
      host: fc.constantFrom(0, 2),
    });
    fc.assert(
      fc.property(roomArb, partArb, fc.double({ min: -1, max: 1, noNaN: true }), (r, q, frac) => {
        const p = propRoom(r);
        const [p0] = wallStarts(p);
        const a = vec(p0!.x + q.t * r.w * p.u.x, p0!.y + q.t * r.w * p.u.y);
        const b = vec(a.x + r.h * p.n.x, a.y + r.h * p.n.y);
        const [part] = p.f.run('wall.create', {
          storeyId: p.f.storeyId,
          typeId: p.f.type('Příčka 125'),
          referenceLine: 'axis',
          path: { kind: 'line', start: a, end: b },
          connections: [
            { end: 'start', wallId: p.walls[0], at: 'ATPATH' },
            { end: 'end', wallId: p.walls[2], at: 'ATPATH' },
          ],
        });
        const rel = relationCount(p);
        const d = frac * (r.h / 2 - 300);
        p.f.run('wall.offset', { wallId: p.walls[q.host], distance: d });
        const s = path(p, part!);
        const h0 = path(p, p.walls[0]!);
        const h2 = path(p, p.walls[2]!);
        expect(lineDist(s.start, h0.start, h0.end)).toBeLessThan(TOL);
        expect(lineDist(s.end, h2.start, h2.end)).toBeLessThan(TOL);
        expect(relationCount(p)).toBe(rel);
        // Délka příčky = nová vzdálenost hostitelů; směr kolmo jako předtím.
        const len = Math.hypot(s.end.x - s.start.x, s.end.y - s.start.y);
        expect(Math.abs(len - lineDist(h2.start, h0.start, h0.end))).toBeLessThan(TOL);
        const dir = unit(s.start, s.end);
        expect(Math.abs(dir.x * p.n.y - dir.y * p.n.x)).toBeLessThan(1e-9);
      }),
      RUNS,
    );
  });

  it('základ 24: otočení celé místnosti o libovolný úhel zachová napojení a rohy', () => {
    fc.assert(
      fc.property(roomArb, fc.double({ min: -180, max: 180, noNaN: true }), (r, angleDeg) => {
        const p = propRoom(r);
        const rel = relationCount(p);
        p.f.run('wall.rotate', { wallIds: [...p.walls], center: vec(r.ox, r.oy), angleDeg });
        cornersMeet(p);
        expect(relationCount(p)).toBe(rel);
      }),
      RUNS,
    );
  });
});
