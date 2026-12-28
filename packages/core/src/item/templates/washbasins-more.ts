// Dvojumyvadlo a umyvadlo zapuštěné do desky (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5). Dvojumyvadlo je jeden
// kus keramiky 1 200 × 480 se dvěma mísami, zapuštěné je oválná mísa 520 × 380. Značky jsou z makety.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import { CUT_ROLE, VOID_ROLE, type PartDef } from '../../item-template/custom-types.ts';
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
  supplyOf,
  waste,
  wasteOf,
  yesNo,
} from './sanitary-parts.ts';
import { num, seg, type ItemTemplate } from './spec.ts';

/** Zadní plocha s bateriemi, okraj vpředu a okraj kolem mísy; osa baterie od stěny (mm). */
const [BACK, FRONT, SIDE, TAP_Y] = [110, 40, 45, 60];
/** Zaoblení rohů umyvadla a mísy (mm). */
const [CORNER, BOWL_R] = [40, 80];

/** Díly jedné mísy: `k` = −1 levá, 1 pravá; díly mají vlastní id. */
function basin(k: -1 | 1): PartDef[] {
  const x = `width / 2 + ${k} * width / 4`;
  const own = (p: PartDef): PartDef => ({ ...p, id: `${p.id}${k < 0 ? 1 : 2}` });
  const hollow: PartDef = {
    ...{ id: 'misa', name: 'Mísa', role: VOID_ROLE, from: ['umyvadlo'] },
    shape: {
      ...{ kind: 'loft', axis: 'z', baseFillet: 20, segments: 48 },
      sections: [
        { at: '-deep', contour: { roundRect: ['bw * 0.8', 'bh * 0.7', BOWL_R * 0.7] } },
        { at: 0, contour: { roundRect: ['bw', 'bh', BOWL_R] } },
        { at: 5, contour: { roundRect: ['bw', 'bh', BOWL_R] } },
      ],
    },
    ...{ x, y: 'by', z: 'rim' },
  };
  return [
    hollow,
    waste({ x, y: 'by', z: 'rim - deep' }),
    ...mixer({ x, y: TAP_Y, z: 'rim' }, 'tap'),
    ...bottleTrap(x, 'by', 'rim - bowl', 'trap and drain < rim - bowl - 60 and drain > 90'),
  ].map(own);
}

export const WASHBASIN_DOUBLE: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'washbasinDouble', name: 'Dvojumyvadlo', markPrefix: 'U', ifcPredefined: 'WASHHANDBASIN' },
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 1200, 900, 1800),
      mmOf('depth', 'Hloubka', 480, 400, 600),
      mmOf('rim', 'Horní hrana nad podlahou', 850, 500, 1100),
      mmOf('bowl', 'Výška keramiky', 160, 120, 300),
      drainOf(550, 900),
      ...[supplyOf(580), portGapOf(100)],
      yesNo('tap', 'Baterie'),
      yesNo('trap', 'Sifon'),
    ],
    derived: [
      { key: 'bw', formula: `width / 2 - ${2 * SIDE}` },
      { key: 'bh', formula: `depth - ${BACK + FRONT}` },
      { key: 'by', formula: `${BACK} + bh / 2` },
      { key: 'deep', formula: 'bowl - 30' },
    ],
    checks: [{ formula: 'drain < rim', message: 'osa odpadu musí být pod horní hranou' }],
    roles: [CERAMIC, METAL],
    parts: [
      {
        ...{ id: 'umyvadlo', name: 'Umyvadlo', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 6, baseFillet: 12 },
          sections: ['-bowl', 0].map((at) => ({
            ...{
              at,
              contour: { roundRect: ['width', 'depth', 8, CORNER] },
              shift: [0, 'depth / 2'] as const,
            },
          })),
        },
        ...{ x: 'width / 2', y: 0, z: 'rim' },
      },
      ...basin(-1),
      ...basin(1),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'rim') }),
    plan: (p) => {
      const [w, d, tap] = [num(p, 'width'), num(p, 'depth'), num(p, 'tap') !== 0];
      const outline = shapeAt('roundRect', [w, d, 8, CORNER], w / 2, d / 2, 'outline');
      const [bh, axes] = [d - BACK - FRONT, [w / 4, (3 * w) / 4]];
      const bowls = axes.flatMap((x) => [
        ...shapeAt('roundRect', [w / 2 - 2 * SIDE, bh, BOWL_R], x, BACK + bh / 2),
        ...(tap ? [circle(x, TAP_Y, 18)] : []),
      ]);
      const fine = axes.flatMap((x) => [
        circle(x, BACK + bh / 2, 23),
        ...(tap ? [seg(x, TAP_Y, x, TAP_Y + 110)] : []),
      ]);
      return { coarse: outline, medium: [...outline, ...bowls], fine: [...outline, ...bowls, ...fine] };
    },
  },
);

/** Okraj oválné mísy: šířka, výška nad deskou a přesah přes otvor v ní (mm). */
const [RIM, ABOVE, LIP] = [30, 20, 15];
const inner = (by: number) => ({ ellipse: [`width - ${by}`, `depth - ${by}`] });

export const WASHBASIN_INSET: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'washbasinInset', name: 'Umyvadlo zapuštěné', markPrefix: 'UD', ifcPredefined: 'WASHHANDBASIN' },
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 520, 360, 700),
      mmOf('depth', 'Hloubka', 380, 300, 520),
      mmOf('height', 'Výška', 180, 120, 240),
      ...[supplyOf(580), portGapOf(100), wasteOf(530)],
    ],
    roles: [CERAMIC, METAL],
    parts: [
      {
        ...{ id: 'umyvadlo', name: 'Umyvadlo', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', smooth: true, rimFillet: 5, baseFillet: 8 },
          sections: [
            { at: 0, contour: { ellipse: ['width * 0.5', 'depth * 0.5'] } },
            { at: 'height * 0.45', contour: { ellipse: ['width * 0.84', 'depth * 0.84'] } },
            { at: `height - ${ABOVE + 1}`, contour: inner(2 * LIP) },
            { at: `height - ${ABOVE}`, contour: inner(0), edge: true },
            { at: 'height', contour: inner(0) },
          ],
          hollow: {
            ...{ smooth: true, bottomFillet: 12 },
            sections: [
              {
                ...{ at: 'height', edge: true },
                contour: inner(2 * RIM),
              },
              { at: 'height * 0.45', contour: { ellipse: ['width * 0.75', 'depth * 0.75'] } },
              { at: 14, contour: { ellipse: ['width * 0.36', 'depth * 0.36'] } },
            ],
          },
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
      },
      waste({ x: 'width / 2', y: 'depth / 2', z: 14 }),
      // Otvor v desce: tělo mísy pod okrajem, který na desce leží.
      {
        ...{ id: 'otvor', name: 'Otvor v desce', role: CUT_ROLE },
        shape: { kind: 'extrusion', axis: 'z', fit: 'exact', contour: inner(2 * LIP - 4) },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0, dz: `height - ${ABOVE}` },
      },
    ],
  },
  {
    seating: { kinds: ['recessed', 'under'], above: () => ABOVE },
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [w, d] = [num(p, 'width'), num(p, 'depth')];
      const oval = (by: number, role?: 'outline') => shapeAt('ellipse', [w - by, d - by], w / 2, d / 2, role);
      const outline = oval(0, 'outline');
      const rim = oval(2 * RIM);
      return {
        coarse: outline,
        medium: [...outline, ...rim],
        fine: [...outline, ...rim, circle(w / 2, d / 2, 23)],
      };
    },
  },
);
