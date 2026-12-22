// Obdélníková vana k obezdění (navrh-3d-tvary T5): tenká akrylátová skořepina s rovným okrajem a vanový panel pod
// ním. Rozměry obvyklé: 1700 × 750 × 600, vnitřek u okraje 1500 × 620, dno 1110 × 500, hloubka 430, opěradlo se
// sklonem asi 35° od svislice, výpust ø 52 u nohou 300 mm od čela. Půdorys = značka českých výkresů.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { ItemParams } from '../types.ts';
import { circle, drainOf, METAL, mmOf, shapeAt, turned, waste } from './sanitary-parts.ts';
import { num, type ItemTemplate } from './spec.ts';

const PLASTIC = { key: 'body', label: 'vana', material: 'sanitary-acrylic' } as const;
const PANEL = { key: 'panel', label: 'vanový panel', material: 'sanitary-acrylic' } as const;
/** Okraj: u hlavy, u nohou a po stranách. */
const [HEAD, FOOT, SIDE] = [110, 85, 62];

/** Vnitřní obrys v okraji: délka, šířka a střed x. */
const innerOf = (p: ItemParams) => {
  const w = num(p, 'width') - HEAD - FOOT;
  return { w, d: num(p, 'depth') - 2 * SIDE, x: HEAD + w / 2 };
};

export const BATHTUB: ItemTemplate = builtinItemTemplate(
  {
    id: 'bathtub',
    name: 'Vana',
    markPrefix: 'VA',
    ifcPredefined: 'BATH',
    function: 'fixture',
    params: [
      mmOf('width', 'Délka', 1700, 1200, 2200),
      mmOf('depth', 'Šířka', 750, 600, 1200),
      mmOf('height', 'Výška', 600, 400, 800),
      drainOf(100, 400),
    ],
    derived: [
      { key: 'iw', formula: `width - ${HEAD + FOOT}` },
      { key: 'id', formula: `depth - ${2 * SIDE}` },
      { key: 'ix', formula: `${HEAD} + iw / 2` },
      { key: 'deep', formula: 'clamp(height - 160, 260, 430)' },
      { key: 'back', formula: 'deep * 0.72' },
      { key: 'bw', formula: 'iw - back - 60' },
      { key: 'bd', formula: 'id - 110' },
      { key: 'bx', formula: `${HEAD} + back + bw / 2` },
      { key: 'bottom', formula: 'height - deep' },
    ],
    checks: [{ formula: 'drain < height', message: 'osa odpadu musí být pod okrajem' }],
    roles: [PLASTIC, PANEL, METAL],
    parts: [
      {
        ...{ id: 'vana', name: 'Vana', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 7, baseFillet: 76, segments: 80 },
          sections: [
            {
              at: 'bottom - 7',
              contour: { roundRect: ['bw + 14', 'bd + 14', 97] },
              shift: ['bx', 'depth / 2'],
            },
            {
              at: 'height - 32',
              contour: { roundRect: ['iw + 16', 'id + 16', 88] },
              shift: ['ix', 'depth / 2'],
            },
            {
              at: 'height - 31',
              contour: { roundRect: ['width', 'depth', 12] },
              shift: ['width / 2', 'depth / 2'],
              edge: true,
            },
            {
              at: 'height',
              contour: { roundRect: ['width', 'depth', 12] },
              shift: ['width / 2', 'depth / 2'],
            },
          ],
          hollow: {
            rimFillet: 12,
            bottomFillet: 70,
            sections: [
              {
                at: 'height',
                contour: { roundRect: ['iw', 'id', 80] },
                shift: ['ix', 'depth / 2'],
                edge: true,
              },
              { at: 'bottom', contour: { roundRect: ['bw', 'bd', 90] }, shift: ['bx', 'depth / 2'] },
            ],
          },
        },
        ...{ x: 0, y: 0, z: 0 },
      },
      {
        ...{ id: 'panel', name: 'Vanový panel', role: 'panel' },
        shape: {
          ...{ kind: 'loft', axis: 'z', segments: 32 },
          // Horní hrana panelu = spodní hrana okraje: v pohledu jedna čára, ne dvě milimetr od sebe.
          sections: [0, 'height - 31'].map((at) => ({
            ...{ at, contour: { roundRect: ['width - 16', 'depth - 16', 8] } },
          })),
          hollow: {
            through: true,
            sections: ['height - 31', 0].map((at) => ({
              ...{ at, contour: { roundRect: ['width - 40', 'depth - 40', 2] } },
            })),
          },
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
      },
      waste({ x: 'bx + bw / 2 - 150', y: 'depth / 2', z: 'bottom' }),
      // Přepad na stěně u nohou.
      turned(
        'prepad',
        'Přepad',
        { x: `width - ${FOOT} - 16`, y: 'depth / 2', z: 'height - 105' },
        {
          points: [
            [0, -10],
            [30, -10],
            [30, 2],
            [26, 6],
            [0, 6],
          ]
            .map(([r, h]) => [r as number, -(h as number)] as const)
            .reverse(),
        },
        'x',
      ),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [w, d, h, b] = [num(p, 'width'), num(p, 'depth'), num(p, 'height'), innerOf(p)];
      const outline = shapeAt('roundRect', [w, d, 0], w / 2, d / 2, 'outline');
      const inner = shapeAt('roundRect', [b.w, b.d, 80], b.x, d / 2);
      const deep = Math.min(430, Math.max(260, h - 160));
      const back = deep * 0.72;
      const [fw, fd] = [b.w - back - 60, b.d - 110];
      const floor = shapeAt('roundRect', [fw, fd, 90], HEAD + back + fw / 2, d / 2);
      const hole = circle(HEAD + back + fw - 150, d / 2, 26);
      return {
        coarse: outline,
        medium: [...outline, ...inner, hole],
        fine: [...outline, ...inner, ...floor, hole],
      };
    },
  },
);
