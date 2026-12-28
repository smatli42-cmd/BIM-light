// Umyvadla (navrh-3d-tvary T5): závěsné s plochou pro baterii a tenkostěnné na desku. Díly v jazyku šablon,
// půdorys = značka českých výkresů (obrys, mísa, výpust, baterie). Rozměry obvyklé: závěsné 600 × 450 × 180,
// horní hrana 850, otvor baterie 60 mm od stěny; na desku 500 × 380 × 140 se stěnou 12.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import {
  bottleTrap,
  CERAMIC,
  circle,
  drainOf,
  METAL,
  mixer,
  mmOf,
  portGapOf,
  shapeAt,
  waste,
  supplyOf,
  wasteOf,
  yesNo,
} from './sanitary-parts.ts';
import { num, type ItemTemplate } from './spec.ts';
import type { ItemParams } from '../types.ts';

/** Plocha za mísou, kde stojí baterie. */
const ledge = (d: number) => Math.min(110, Math.max(45, d * 0.24));

/** Mísa závěsného umyvadla v okraji: [šířka, hloubka, střed y]. */
function bowlOf(p: ItemParams) {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const back = ledge(d);
  return { w: w - 70, h: d - back - 32, y: back + (d - back - 32) / 2, back };
}

export const WASHBASIN: ItemTemplate = builtinItemTemplate(
  {
    id: 'washbasin',
    name: 'Umyvadlo',
    markPrefix: 'U',
    ifcPredefined: 'WASHHANDBASIN',
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 600, 300, 1200),
      mmOf('depth', 'Hloubka', 450, 250, 650),
      mmOf('rim', 'Horní hrana nad podlahou', 850, 500, 1100),
      mmOf('bowl', 'Výška keramiky', 180, 80, 400),
      drainOf(550, 900),
      ...[supplyOf(580), portGapOf(100)],
      yesNo('tap', 'Baterie'),
      yesNo('trap', 'Sifon'),
    ],
    derived: [
      { key: 'back', formula: 'clamp(depth * 0.24, 45, 110)' },
      { key: 'bw', formula: 'width - 70' },
      { key: 'bh', formula: 'depth - back - 32' },
      { key: 'by', formula: 'back + bh / 2' },
      { key: 'low', formula: 'min(bowl * 0.74, bh * 0.9)' },
      { key: 'floorY', formula: 'back + bh * 0.38' },
      { key: 'slab', formula: 'min(36, bowl * 0.25)' },
    ],
    checks: [
      { formula: 'bowl < rim', message: 'keramika musí být nižší než horní hrana' },
      { formula: 'drain < rim', message: 'osa odpadu musí být pod horní hranou' },
    ],
    roles: [CERAMIC, METAL],
    parts: [
      {
        ...{ id: 'umyvadlo', name: 'Umyvadlo', role: 'body' },
        shape: {
          kind: 'loft',
          axis: 'z',
          smooth: true,
          rimFillet: 6,
          baseFillet: 'min(20, bowl * 0.12)',
          sections: [
            {
              at: '-bowl',
              contour: {
                roundRect: [
                  'max(bw * 0.62, bw - bh * 0.65)',
                  'bh * 0.66 + back * 0.7',
                  20,
                  'min(bh * 0.24, width * 0.16)',
                ],
              },
              shift: [0, '(bh * 0.66 + back * 0.7) / 2'],
            },
            {
              at: '-bowl * 0.6',
              contour: {
                roundRect: [
                  'max(bw * 0.86, bw - bh * 0.24)',
                  'bh * 0.9 + back * 0.85',
                  14,
                  'min(bh * 0.26, width * 0.18)',
                ],
              },
              shift: [0, '(bh * 0.9 + back * 0.85) / 2'],
            },
            {
              at: '-slab',
              contour: { roundRect: ['width', 'depth', 8, 'min(bh * 0.22, width * 0.2)'] },
              shift: [0, 'depth / 2'],
              edge: true,
            },
            {
              at: 0,
              contour: { roundRect: ['width', 'depth', 8, 'min(bh * 0.22, width * 0.2)'] },
              shift: [0, 'depth / 2'],
            },
          ],
          hollow: {
            smooth: true,
            rimFillet: 5,
            bottomFillet: 'min(24, low * 0.3)',
            sections: [
              { at: 0, contour: { superellipse: ['bw', 'bh', 4] }, shift: [0, 'by'], edge: true },
              {
                at: '-low * 0.55',
                contour: { superellipse: ['bw * 0.82', 'bh * 0.82', 4] },
                shift: [0, 'by - bh * 0.02'],
              },
              {
                at: '-low',
                contour: { superellipse: ['bw * 0.46', 'bh * 0.46', 4] },
                shift: [0, 'floorY'],
              },
            ],
          },
        },
        ...{ x: 'width / 2', y: 0, z: 'rim' },
      },
      waste({ x: 'width / 2', y: 'floorY', z: 'rim - low' }),
      ...mixer({ x: 'width / 2', y: 'back / 2 + 6', z: 'rim' }, 'tap'),
      ...bottleTrap('width / 2', 'floorY', 'rim - bowl', 'trap and drain < rim - bowl - 60 and drain > 90'),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'rim') }),
    plan: (p) => {
      const [w, d, b] = [num(p, 'width'), num(p, 'depth'), bowlOf(p)];
      const outline = shapeAt('roundRect', [w, d, 8, Math.min(b.h * 0.22, w * 0.2)], w / 2, d / 2, 'outline');
      const basin = shapeAt('superellipse', [b.w, b.h, 4], w / 2, b.y);
      const tap = num(p, 'tap') ? [circle(w / 2, b.back / 2 + 6, 18)] : [];
      const drain = circle(w / 2, b.back + b.h * 0.38, 23);
      return {
        coarse: outline,
        medium: [...outline, ...basin, ...tap],
        fine: [...outline, ...basin, ...tap, drain],
      };
    },
  },
);

/** Zaoblení rohů umyvadla na desku omezené rozměrem (velké = ovál / kruh). */
const cornerOf = (p: ItemParams) =>
  Math.min(num(p, 'corner'), Math.min(num(p, 'width'), num(p, 'depth')) / 2);

export const WASHBASIN_TOP: ItemTemplate = builtinItemTemplate(
  {
    id: 'washbasinTop',
    name: 'Umyvadlová mísa',
    markPrefix: 'UD',
    ifcPredefined: 'WASHHANDBASIN',
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 500, 300, 800),
      mmOf('depth', 'Hloubka', 380, 260, 600),
      mmOf('height', 'Výška', 140, 90, 220),
      mmOf('corner', 'Zaoblení rohů', 110, 20, 300),
      ...[supplyOf(580), portGapOf(100), wasteOf(530)],
    ],
    derived: [
      { key: 'r', formula: 'min(corner, width / 2, depth / 2)' },
      { key: 'foot', formula: 'height * 0.32' },
      { key: 'rf', formula: 'max(r - foot, 8)' },
    ],
    roles: [CERAMIC, METAL],
    parts: [
      {
        ...{ id: 'umyvadlo', name: 'Umyvadlo', role: 'body' },
        shape: {
          kind: 'loft',
          axis: 'z',
          smooth: true,
          rimFillet: 5,
          baseFillet: 6,
          sections: [
            { at: 0, contour: { roundRect: ['width - 2 * foot', 'depth - 2 * foot', 'rf'] } },
            { at: 'height * 0.4', contour: { roundRect: ['width - foot', 'depth - foot', '(rf + r) / 2'] } },
            { at: 'height', contour: { roundRect: ['width', 'depth', 'r'] } },
          ],
          hollow: {
            smooth: true,
            bottomFillet: 'min(height, depth - 2 * foot) * 0.18',
            sections: [
              { at: 'height', contour: { roundRect: ['width - 24', 'depth - 24', 'r - 12'] }, edge: true },
              {
                at: 'height * 0.45',
                contour: {
                  roundRect: ['width - foot - 28', 'depth - foot - 28', 'max((rf + r) / 2 - 14, 4)'],
                },
              },
              {
                at: 14,
                contour: { roundRect: ['width - 2 * foot - 34', 'depth - 2 * foot - 34', 'max(rf - 17, 4)'] },
              },
            ],
          },
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
      },
      waste({ x: 'width / 2', y: 'depth / 2', z: 14 }),
      // Otvor odpadu v desce – umyvadlo se díky němu samo posadí na pracovní desku.
      {
        ...{ id: 'otvor', name: 'Otvor odpadu', role: 'výřez' },
        shape: { kind: 'cylinder', axis: 'z', sides: 24 },
        ...{ x: 'width / 2 - 22.5', y: 'depth / 2 - 22.5', z: -60, dx: 45, dy: 45, dz: 60 },
      },
    ],
  },
  {
    seating: { kinds: ['top', 'recessed', 'under'], above: () => 20 },
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [w, d, r] = [num(p, 'width'), num(p, 'depth'), cornerOf(p)];
      const outline = shapeAt('roundRect', [w, d, r], w / 2, d / 2, 'outline');
      const rim = shapeAt('roundRect', [w - 24, d - 24, Math.max(r - 12, 0)], w / 2, d / 2);
      return {
        coarse: outline,
        medium: [...outline, ...rim],
        fine: [...outline, ...rim, circle(w / 2, d / 2, 23)],
      };
    },
  },
);
