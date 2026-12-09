// Testy vlastností desky u stěn (průzkum postupu 4.6, krok 5; návrh deska-sleduje-stěny; hlášení uživatele
// 2026-12-09): pro libovolně natočenou a velkou místnost deska navázaná na stěny sleduje jejich posun,
// deska po ose ani malý posun desky nemění spodek / vršek stěn a hrana desky pod řezanou stěnou se v půdorysu
// nekreslí. Dřív to našel uživatel očima.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { dist, vec, type Vec2 } from '../geometry/index.ts';
import {
  corners,
  polygonArea,
  propRoom,
  roomArb,
  wallStarts,
  type PropRoom,
  type RoomInput,
} from '../testing/prop-room.ts';
import { drawView } from '../view/draw-view.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { getSlab } from './queries.ts';

const RUNS = { numRuns: 40 };

/**
 * Deska nepřepisuje obrys při změně pod 0,01 mm (slab/link.ts), proto tolerance plochy podle obvodu, ne pevná
 * (fronta CI 2026-12-10: posun stěny o 0,0006 mm v místnosti 2 × 2 m dal rozdíl 1,0 mm²).
 */
const areaClose = (outline: readonly Vec2[], want: number) =>
  expect(Math.abs(polygonArea(outline) - want)).toBeLessThan(
    0.02 * outline.reduce((s, q, i) => s + dist(q, outline[(i + 1) % outline.length] ?? q), 0),
  );
/** Protipříklad z CI (běh 48426007224): drobný posun stěny pod přesností desky. */
const TINY: [RoomInput, { wall: number; frac: number }[]] = [
  { angle: 0, w: 2000, h: 2000, ox: 0, oy: 0 },
  [{ wall: 0, frac: -0.00000441176470502569 }],
];
const HALF = 150; // polovina tloušťky Zdiva 300: vnitřní líc je 150 mm od osy

const typeId = (p: PropRoom, name: string) =>
  Object.values(p.f.model.slabTypes).find((t) => t.name === name)!.id;

/** Obdélník vnitřních líců (osa posunutá o půl tloušťky dovnitř). */
function innerRect(r: RoomInput): Vec2[] {
  const c = corners(r);
  const u = vec(c[1]!.x - c[0]!.x, c[1]!.y - c[0]!.y);
  const n = vec(c[3]!.x - c[0]!.x, c[3]!.y - c[0]!.y);
  const [ul, nl] = [Math.hypot(u.x, u.y), Math.hypot(n.x, n.y)];
  const s = (a: number, b: number) =>
    vec(c[0]!.x + (a * u.x) / ul + (b * n.x) / nl, c[0]!.y + (a * u.y) / ul + (b * n.y) / nl);
  return [s(HALF, HALF), s(r.w - HALF, HALF), s(r.w - HALF, r.h - HALF), s(HALF, r.h - HALF)];
}

/** Deska: 'axis' = podle stěn po ose (walls.loopOf), 'touch' = obrys po vnitřních lících (vazba dotykem). */
function slab(p: PropRoom, r: RoomInput, how: 'axis' | 'touch', type: string, topOffset = 0): string {
  const base = { storeyId: p.f.storeyId, typeId: typeId(p, type), topOffset };
  const extra =
    how === 'axis' ? { walls: { loopOf: p.walls[0], reference: 'axis' } } : { outline: innerRect(r) };
  return p.f.run('slab.create', { ...base, ...extra })[0]!;
}

const heights = (p: PropRoom) =>
  p.walls.map((id) => {
    const h = wallHeight(p.f.model, p.f.wall(id));
    return [Math.round(h.bottom * 1000) / 1000, Math.round(h.top * 1000) / 1000];
  });

/** Nakreslená délka obrysu desky v půdorysu (mm). */
function drawn(p: PropRoom, id: string): number {
  const lines = drawView(p.f.model, p.f.viewId).primitives.filter(
    (q): q is Extract<Primitive, { kind: 'line' }> => q.kind === 'line' && q.source?.elementId === id,
  );
  return lines.reduce((sum, l) => {
    const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
    return sum + pts.slice(1).reduce((s, q, i) => s + dist(pts[i]!, q), 0);
  }, 0);
}

const offsetsArb = fc.array(
  fc.record({ wall: fc.integer({ min: 0, max: 3 }), frac: fc.double({ min: -1, max: 1, noNaN: true }) }),
  { minLength: 1, maxLength: 3 },
);

describe('průzkum postupu 4.6 / navrh-deska-sleduje-steny: deska navázaná na stěny sleduje jejich líc', () => {
  it('navrh-deska-sleduje-steny 3.2: po libovolných posunech stěn je deska po ose = obdélník os stěn', () => {
    fc.assert(
      fc.property(roomArb, offsetsArb, (r, moves) => {
        const p = propRoom(r);
        const id = slab(p, r, 'axis', 'Podlaha anhydrit 150');
        for (const m of moves)
          p.f.run('wall.offset', {
            wallId: p.walls[m.wall],
            distance: (m.frac * (Math.min(r.w, r.h) / 2 - 600)) / 3,
          });
        areaClose(getSlab(p.f.model, id).outline, polygonArea(wallStarts(p)));
      }),
      { ...RUNS, examples: [TINY] },
    );
  });

  it('navrh-deska-sleduje-steny 3.2 bod 3: deska po vnitřních lících (dotyk) jde s posunutou stěnou', () => {
    fc.assert(
      fc.property(roomArb, offsetsArb, (r, moves) => {
        const p = propRoom(r);
        const id = slab(p, r, 'touch', 'Podlaha anhydrit 150');
        expect((getSlab(p.f.model, id).edges ?? []).filter((e) => e.link).length).toBe(4);
        for (const m of moves)
          p.f.run('wall.offset', {
            wallId: p.walls[m.wall],
            distance: (m.frac * (Math.min(r.w, r.h) / 2 - 600)) / 3,
          });
        // Vnitřní obdélník: strany os zkrácené o tloušťku stěny na každé straně.
        const c = wallStarts(p);
        const [a, b] = [dist(c[0]!, c[1]!) - 2 * HALF, dist(c[1]!, c[2]!) - 2 * HALF];
        areaClose(getSlab(p.f.model, id).outline, a * b);
      }),
      { ...RUNS, examples: [TINY] },
    );
  });
});

describe('průzkum postupu 4.6 / hlášení uživatele 2026-12-09: deska nemění spodek ani vršek stěn', () => {
  const sideArb = fc.constantFrom<'axis' | 'touch'>('axis', 'touch');
  it('hlášení 2026-12-09: nosná deska po ose nebo po lících (−300…0) nemění spodek ani vršek žádné stěny', () => {
    fc.assert(
      fc.property(roomArb, sideArb, fc.integer({ min: -300, max: 0 }), (r, how, top) => {
        const p = propRoom(r);
        const before = heights(p);
        slab(p, r, how, 'ŽB strop 250', top);
        expect(heights(p)).toEqual(before);
      }),
      RUNS,
    );
  });

  it('hlášení 2026-12-09: posun desky po lících o méně než půl tloušťky stěny nemění spodek ani vršek stěn', () => {
    const shiftArb = fc.record({
      angle: fc.double({ min: 0, max: 360, noNaN: true }),
      len: fc.integer({ min: 0, max: 140 }),
    });
    fc.assert(
      fc.property(roomArb, fc.integer({ min: -300, max: 0 }), shiftArb, (r, top, s) => {
        const p = propRoom(r);
        const before = heights(p);
        const id = slab(p, r, 'touch', 'ŽB strop 250', top);
        const a = (s.angle * Math.PI) / 180;
        p.f.run('slab.move', { slabIds: [id], vector: vec(s.len * Math.cos(a), s.len * Math.sin(a)) });
        expect(heights(p)).toEqual(before);
      }),
      RUNS,
    );
  });
});

describe('průzkum postupu 4.6 / hlášení uživatele 2026-12-09: hrana desky pod řezanou stěnou se nekreslí', () => {
  it('hlášení 2026-12-09: deska po ose stěn nemá v půdorysu žádnou viditelnou hranu', () => {
    fc.assert(
      fc.property(roomArb, (r) => {
        const p = propRoom(r);
        expect(drawn(p, slab(p, r, 'axis', 'Podlaha anhydrit 150'))).toBeLessThan(1);
      }),
      RUNS,
    );
  });

  it('hlášení 2026-12-09: deska po vnitřních lících má v půdorysu celý obvod', () => {
    fc.assert(
      fc.property(roomArb, (r) => {
        const p = propRoom(r);
        const perimeter = 2 * (r.w + r.h) - 8 * HALF;
        expect(Math.abs(drawn(p, slab(p, r, 'touch', 'Podlaha anhydrit 150')) - perimeter)).toBeLessThan(1);
      }),
      RUNS,
    );
  });
});
