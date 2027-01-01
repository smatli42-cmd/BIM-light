// Výřez schodiště uprostřed stropu, rohem těsně u nároží valby, a zdi po jeho obvodu připojené ke střeše (nález
// z praxe 1. 1. 2027): zeď v rohu vyčnívala až pod bednění. Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { exactCutRows } from '../section/content.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';

const [LONG, WIDE, LOW] = [14000, 10000, 800];
const SLOPE = 22;

interface Place {
  /** Roh výřezu u nároží. */
  readonly corner: readonly [number, number];
  /** O kolik je líc zdi uvnitř výřezu (záporné = zeď zasahuje pod strop). */
  readonly shift: number;
  /** Zeď stojí vně výřezu, ne v něm. */
  readonly outside: boolean;
  /** Jen dvě zdi v rohu u nároží (jejich druhý konec je kousek za výřezem nebo před ním). */
  readonly two?: boolean;
}

/** Valba 22° nad 14 × 10 m, strop s výřezem 2,5 × 3 m a čtyři zdi kolem něj; `joined` = strop napojený na střechu. */
function house({ corner: [x, y], shift, outside, two }: Place, joined: boolean) {
  const f = fixture();
  const { storeyId } = f;
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: SLOPE, refOffset: 2409 },
    rect: { a: vec(0, 0), b: vec(LONG, WIDE) },
  });
  const [x2, y2] = [x + 2500, y + 3000];
  if (joined) {
    const [slabId = ''] = f.run('slab.create', {
      ...{ storeyId, typeId: 'slab-type-ceiling-attic', slabFunction: 'ceiling', topOffset: 3214 },
      rect: { a: vec(LOW, LOW), b: vec(LONG - LOW, WIDE - LOW) },
    });
    f.run('slab.joinRoof', { slabId, roofId });
    const outline = [vec(x, y), vec(x2, y), vec(x2, y2), vec(x, y2)];
    f.run('slabOpening.create', { storeyId, outline, slabIds: [slabId] });
  }
  const s = shift;
  const ring = [vec(x + s, y + s), vec(x2 - s, y + s), vec(x2 - s, y2 - s), vec(x + s, y2 - s)];
  const walls = (two ? [3, 0] : [0, 1, 2, 3]).map((i) => {
    const [p, q] = [ring[i], ring[(i + 1) % 4]] as [Vec2, Vec2];
    return outside ? f.line(q, p) : f.line(p, q);
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  return { f, walls };
}
type House = ReturnType<typeof house>;

const volume = ({ f, walls }: House, of: '3d' | 'schedule') =>
  walls.reduce((sum, id) => {
    const w = f.wall(id);
    if (of === 'schedule') return sum + wallQuantities(f.model, w, 0).volume;
    return sum + wallSolids(f.model, w).reduce((a, s) => a + solidVolume(s) / 1e9, 0);
  }, 0);

/** Nejvyšší bod zdí v řezu napříč rohem u nároží. */
function cutTop({ f, walls }: House, [x, y]: readonly [number, number]): number {
  const [id = ''] = f.run('section.create', { start: vec(x - 400, y + 90), end: vec(x + 900, y + 90) });
  const rows = exactCutRows(f.model, f.model.sections[id]!).filter((r) => walls.includes(r.elementId));
  return Math.max(...rows.flatMap((r) => r.pieces.map((q) => q.top)));
}

const PLACES: Place[] = [
  // Celá zeď až pod bedněním: výřez uvnitř plochy byl díra, kterou líc střechy ztratil.
  { corner: [1560, 1560], shift: 0, outside: false },
  { corner: [1900, 1650], shift: 0, outside: true },
  // Jen klín v rohu: zeď zasahuje kousek pod strop, nebo mezi ní a výřezem zbývá úzký proužek stropu.
  { corner: [1560, 1560], shift: -40, outside: true },
  { corner: [1560, 1560], shift: 40, outside: true },
  { corner: [1650, 1850], shift: -140, outside: false },
  { corner: [1560, 1560], shift: -140, outside: false, two: true },
  { corner: [1900, 1650], shift: -100, outside: true, two: true },
  // Roh zdí, ve kterém množinová knihovna odečtený kus přidala.
  { corner: [2186, 1972], shift: 45, outside: true },
  { corner: [1898, 2174], shift: 1, outside: true },
];

describe('nález z praxe 1. 1. / zdi kolem výřezu schodiště u nároží', () => {
  it.each(PLACES)(
    'řez, 3D (IFC) i výkaz jako bez stropu: $corner, $shift, vně $outside, dvě $two',
    (place) => {
      const [plain, own] = [house(place, false), house(place, true)];
      for (const of of ['3d', 'schedule'] as const) expect(volume(own, of)).toBeCloseTo(volume(plain, of), 3);
      const tops = [plain, own].map((h) => cutTop(h, place.corner)) as [number, number];
      expect(tops[0]).toBeGreaterThan(2500);
      expect(Math.abs(tops[1] - tops[0])).toBeLessThan(2);
    },
  );
});
