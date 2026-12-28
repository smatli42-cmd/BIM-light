// Vana volná a rohová (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): volná je ovál 1 700 × 780, rohová má rovné
// strany 1 400 v rohu a oblouk do místnosti. Rohová má roh vlevo, v pravém rohu se zrcadlí (fixture/place.ts).
import type { Vec2 } from '../../geometry/index.ts';
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { Formula } from '../../item-template/custom-types.ts';
import { circle, drainOf, loop, METAL, mmOf, shapeAt, waste } from './sanitary-parts.ts';
import { num, type ItemTemplate } from './spec.ts';

const PLASTIC = { key: 'body', label: 'vana', material: 'sanitary-acrylic' } as const;
const IFC = { markPrefix: 'VA', ifcPredefined: 'BATH', function: 'fixture' } as const;
/** Hloubka vany od okraje (mm). */
const DEEP = { key: 'deep', formula: 'clamp(height - 150, 260, 430)' };
const BOTTOM = { key: 'bottom', formula: 'height - deep' };

export const BATHTUB_FREE: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'bathtubFree', name: 'Vana volná', ...IFC },
    params: [
      mmOf('width', 'Délka', 1700, 1400, 2000),
      mmOf('depth', 'Šířka', 780, 680, 1000),
      mmOf('height', 'Výška', 580, 450, 750),
    ],
    derived: [DEEP, BOTTOM],
    roles: [PLASTIC, METAL],
    parts: [
      {
        ...{ id: 'vana', name: 'Vana', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 14, baseFillet: 10, segments: 80 },
          sections: [
            { at: 0, contour: { roundRect: ['width - 260', 'depth - 160', 'depth / 2 - 80'] } },
            { at: 'height', contour: { roundRect: ['width', 'depth', 'depth / 2'] } },
          ],
          hollow: {
            ...{ rimFillet: 14, bottomFillet: 70 },
            sections: [
              {
                ...{ at: 'height', edge: true },
                contour: { roundRect: ['width - 100', 'depth - 100', 'depth / 2 - 50'] },
              },
              { at: 'bottom', contour: { roundRect: ['width - 580', 'depth - 300', 'depth / 2 - 150'] } },
            ],
          },
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
      },
      waste({ x: 'width / 2', y: 'depth / 2', z: 'bottom' }),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [w, d] = [num(p, 'width'), num(p, 'depth')];
      const oval = (l: number, s: number, role?: 'outline') =>
        shapeAt('roundRect', [w - l, d - s, (d - s) / 2], w / 2, d / 2, role);
      const outline = oval(0, 0, 'outline');
      const medium = [...outline, ...oval(100, 100), circle(w / 2, d / 2, 26)];
      return { coarse: outline, medium, fine: [...medium, ...oval(580, 300)] };
    },
  },
);

/** Rovný konec strany u oblouku (mm), okraj u stěn a u oblouku. */
const [STRAIGHT, EDGE] = [500, 90];
/** Dno: odstup od stěn a od oblouku (mm). */
const FLOOR = { wall: 220, front: 270 } as const;
/** Výchylka oblouku čtvrtkruhu (tangens čtvrtiny úhlu). */
const QUARTER = Math.SQRT2 - 1;

/** Obrys rohové vany s odstupem od stěn, od oblouku a zaoblením tří rohů. */
const cornerContour = (wall: number, front: number, r: number) => {
  const end: Formula = `width - ${front}`;
  return {
    points: [
      [wall + r, wall],
      [`width - ${front + r}`, wall],
      [end, wall + r],
      [end, STRAIGHT],
      [STRAIGHT, end],
      [wall + r, end],
      [wall, `width - ${front + r}`],
      [wall, wall + r],
    ] as const,
    bulges: [0, QUARTER, 0, QUARTER, 0, QUARTER, 0, QUARTER],
  };
};

/** Týž obrys jako body značky. */
function cornerRing(w: number, wall: number, front: number, r: number): Vec2[] {
  const end = w - front;
  const arc = (x: number, y: number, rad: number, from: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((from + (90 * i) / n) * Math.PI) / 180;
      return { x: x + rad * Math.cos(a), y: y + rad * Math.sin(a) };
    });
  return [
    ...arc(end - r, wall + r, r, -90, 6),
    ...arc(STRAIGHT, STRAIGHT, end - STRAIGHT, 0, 24),
    ...arc(wall + r, end - r, r, 90, 6),
    ...arc(wall + r, wall + r, r, 180, 6),
  ];
}

export const BATHTUB_CORNER: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'bathtubCorner', name: 'Vana rohová', ...IFC },
    params: [
      mmOf('width', 'Strana', 1400, 1200, 1700),
      mmOf('height', 'Výška', 600, 450, 750),
      drainOf(100, 400),
    ],
    derived: [DEEP, BOTTOM],
    checks: [{ formula: 'drain < height', message: 'osa odpadu musí být pod okrajem' }],
    roles: [PLASTIC, METAL],
    parts: [
      {
        ...{ id: 'vana', name: 'Vana', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 8, segments: 96 },
          sections: [0, 'height'].map((at) => ({ at, contour: cornerContour(0, 0, 10) })),
          hollow: {
            ...{ rimFillet: 12, bottomFillet: 60 },
            sections: [
              { at: 'height', contour: cornerContour(EDGE, EDGE, 70), edge: true },
              { at: 'bottom', contour: cornerContour(FLOOR.wall, FLOOR.front, 70) },
            ],
          },
        },
        ...{ x: 0, y: 0, z: 0 },
      },
      waste({ x: 'width * 0.265', y: 'width * 0.235 + 40', z: 'bottom' }),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'width'), height: num(p, 'height') }),
    plan: (p) => {
      const w = num(p, 'width');
      const outline = [loop(cornerRing(w, 0, 0, 0.01))];
      const inner = loop(cornerRing(w, EDGE, EDGE, 70), 'inner');
      const medium = [...outline, inner, circle(w * 0.265, w * 0.235 + 40, 26)];
      return {
        coarse: outline,
        medium,
        fine: [...medium, loop(cornerRing(w, FLOOR.wall, FLOOR.front, 70), 'inner')],
      };
    },
  },
);
