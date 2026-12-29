// WC (navrh-3d-tvary T5): kombi se stojící mísou a nádržkou a závěsné s tlačítkem splachování na stěně. Tělo je
// přechod mezi obrysy „D“ s prohlubní mísy, sedátko prstenec, poklop zavřený nebo zvednutý. Rozměry obvyklé: kombi
// 360 × 650 × 800, závěsné 360 × 530, závěsné s mísou ve 400 a sedátkem ve 440. Půdorys = značka českých výkresů.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { Formula, LoftHollow, PartDef } from '../../item-template/custom-types.ts';
import type { ItemParams, SymbolShape } from '../types.ts';
import { CERAMIC, circle, drainOf, METAL, mmOf, shapeAt, supplyOf, turned, yesNo } from './sanitary-parts.ts';
import { num, rect, seg, type ItemTemplate } from './spec.ts';

const SEAT = { key: 'seat', label: 'sedátko a poklop', material: 'sanitary-acrylic' } as const;
/** Keramika končí tolik pod horní hranou poklopu: hrana mísy závěsného WC je 400 (návrh zařizovacích předmětů 3). */
export const LID_TOP = 40;

/**
 * Míry mísy: `y0` = záda mísy (před nádržkou), `len` délka mísy od nich, `rim` horní hrana keramiky, `side` rovné boky.
 */
const BOWL = [
  { key: 'rim', formula: `seat - ${LID_TOP}` },
  { key: 'len', formula: 'depth - y0' },
  { key: 'side', formula: 'max(len - width * 0.52, len * 0.3)' },
  { key: 'ow', formula: 'width - 110' },
  { key: 'ol', formula: 'len - 165' },
  { key: 'oy', formula: 'y0 + 110 + ol / 2' },
];

/** Prohlubeň mísy: oválný otvor sedátka se svažuje dozadu k odtoku. */
const PAN: LoftHollow = {
  smooth: true,
  rimFillet: 6,
  bottomFillet: 18,
  sections: [
    { at: 'rim', contour: { superellipse: ['ow', 'ol', 2.4] }, shift: [0, 'oy'] },
    {
      at: 'rim * 0.72',
      contour: { superellipse: ['ow * 0.8', 'ol * 0.76', 2.3] },
      shift: [0, 'oy - ol * 0.05'],
    },
    {
      at: 'rim * 0.42',
      contour: { superellipse: ['ow * 0.42', 'ol * 0.34', 2.2] },
      shift: [0, 'oy - ol * 0.12'],
    },
  ],
};

/** Obrys sedátka: „D“ o něco menší než mísa, záda před panty. */
const SEAT_D = { dShape: ['width - 6', 'len - 58', 'max(side - 58, 10)', 2.2] };

/** Sedátko (prstenec), poklop zavřený nebo zvednutý a panty. */
function seatParts(): PartDef[] {
  const at = { x: 'width / 2', y: 'y0 + 55' };
  const flat = (id: string, name: string, h: number, z: Formula, x: object): PartDef => ({
    ...{ id, name, role: 'seat' },
    shape: {
      ...{ kind: 'loft', axis: 'z', segments: 48, rimFillet: 6, baseFillet: 3 },
      sections: [0, h].map((q) => ({ at: q, contour: SEAT_D })),
      ...x,
    },
    ...{ ...at, z },
  });
  const hole = [17, 0].map((q) => ({
    at: q,
    contour: { superellipse: ['ow - 14', 'ol - 14', 2.4] },
    shift: [0, 'oy - y0 - 55'] as const,
  }));
  const hinge = (k: number): PartDef => ({
    ...{ id: `pant${k}`, name: 'Pant', role: 'metal' },
    shape: { kind: 'cylinder', axis: 'x', sides: 20 },
    ...{ x: `width / 2 + ${k * 78} - 16`, y: 'y0 + 32', z: 'rim + 2', dx: 32, dy: 20, dz: 20 },
  });
  return [
    flat('sedatko', 'Sedátko', 17, 'rim + 3', { hollow: { through: true, rimFillet: 5, sections: hole } }),
    { ...flat('poklop', 'Poklop', 18, 'rim + 22', { rimFillet: 9, baseFillet: 2 }), when: 'lid' },
    {
      ...{ id: 'poklop2', name: 'Poklop zvednutý', role: 'seat', when: 'not lid' },
      shape: {
        ...{ kind: 'loft', axis: 'y', segments: 48, rimFillet: 4, baseFillet: 6 },
        sections: [0, 20].map((q) => ({ at: q, contour: SEAT_D })),
      },
      ...{ x: 'width / 2', y: 'y0 + 20', z: 'rim + 24' },
    },
    hinge(-1),
    hinge(1),
  ];
}

/** Vodorovná vypouklá deska na stěně (tlačítko, víčko). */
const plate = (id: string, name: string, role: string, w: number, h: number, t: number, r: number) => ({
  ...{ id, name, role },
  shape: {
    ...({ kind: 'loft', axis: 'y', segments: 32, rimFillet: Math.min(3, t / 2) } as const),
    sections: [0, t].map((q) => ({ at: q, contour: { roundRect: [w, h, r] } })),
  },
});

const LID = yesNo('lid', 'Poklop zavřený');

export const WC: ItemTemplate = builtinItemTemplate(
  {
    id: 'wc',
    name: 'WC kombi',
    markPrefix: 'WC',
    ifcPredefined: 'TOILETPAN',
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 360, 300, 500),
      mmOf('depth', 'Hloubka', 650, 450, 800),
      mmOf('seat', 'Výška sedátka', 420, 300, 550),
      mmOf('height', 'Výška nádržky', 800, 420, 1200),
      drainOf(180, 600),
      supplyOf(200),
      LID,
    ],
    derived: [
      { key: 'tank', formula: 'clamp(depth * 0.26, 120, 180)' },
      { key: 'y0', formula: 'tank - 10' },
      ...BOWL,
      { key: 'cap', formula: 'max(6, min(32, (height - rim) / 3))' },
    ],
    checks: [
      { formula: 'seat <= height', message: 'sedátko nesmí být nad nádržkou' },
      { formula: 'drain < height', message: 'osa odpadu musí být pod nádržkou' },
    ],
    roles: [CERAMIC, SEAT, METAL],
    parts: [
      {
        ...{ id: 'misa', name: 'Mísa', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', smooth: true, rimFillet: 8, baseFillet: 4 },
          sections: [
            {
              at: 0,
              contour: { dShape: ['width * 0.64', 'depth * 0.64', 'depth * 0.42', 2.3] },
              shift: [0, 'depth * 0.13'],
            },
            {
              at: 'rim * 0.38',
              contour: { dShape: ['width * 0.62', 'depth * 0.64', 'depth * 0.4', 2.2] },
              shift: [0, 'depth * 0.12'],
            },
            {
              at: 'rim * 0.78',
              contour: { dShape: ['width * 0.9', 'depth * 0.87', 'y0 + side - depth * 0.09', 2.2] },
              shift: [0, 'depth * 0.06'],
            },
            { at: 'rim', contour: { dShape: ['width', 'depth - 8', 'y0 + side - 8', 2.2] }, shift: [0, 8] },
          ],
          hollow: PAN,
        },
        ...{ x: 'width / 2', y: 0, z: 0 },
      },
      ...seatParts(),
      {
        ...{ id: 'nadrzka', name: 'Nádržka', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', segments: 32, baseFillet: 6 },
          sections: [
            {
              at: 'rim',
              contour: { roundRect: ['width - 36', 'tank - 22', 14, 26] },
              shift: [0, '(tank - 22) / 2'],
            },
            {
              at: 'height - 5 - cap',
              contour: { roundRect: ['width - 8', 'tank - 6', 14, 30] },
              shift: [0, '(tank - 6) / 2'],
            },
          ],
        },
        ...{ x: 'width / 2', y: 0, z: 0 },
      },
      {
        ...{ id: 'viko', name: 'Víko nádržky', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', segments: 32, rimFillet: 'cap * 0.3', baseFillet: 2 },
          sections: ['height - 4 - cap', 'height - 4'].map((q) => ({
            ...{ at: q, contour: { roundRect: ['width', 'tank', 14, 32] }, shift: [0, 'tank / 2'] as const },
          })),
        },
        ...{ x: 'width / 2', y: 0, z: 0 },
      },
      turned(
        'tlacitko',
        'Tlačítko',
        { x: 'width / 2', y: 'tank / 2', z: 'height - 5' },
        {
          points: [
            [0, 0],
            [24, 0],
            [24, 3],
            [22, 5],
            [0, 5],
          ],
        },
      ),
      {
        ...{ id: 'odpad', name: 'Odpad', role: 'body', when: 'drain >= 55 and drain <= rim * 0.7' },
        shape: { kind: 'cylinder', axis: 'y', sides: 32 },
        ...{ x: 'width / 2 - 51', y: 0, z: 'drain - 51', dx: 102, dy: 'depth * 0.2', dz: 102 },
      },
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [w, d] = [num(p, 'width'), num(p, 'depth')];
      const tank = Math.min(180, Math.max(120, d * 0.26));
      const pan = bowlPlan(p, tank - 10, tank);
      const box = rect(0, 0, w, tank, 'outline');
      return {
        coarse: [box, ...pan.outline],
        medium: [box, ...pan.outline, ...pan.opening],
        fine: [box, ...pan.outline, ...pan.seat, ...pan.opening, circle(w / 2, tank / 2, 24)],
      };
    },
  },
);

/** Značka mísy: obrys „D“ od zad `from`, otvor a hrana sedátka (`y0` = záda mísy jako v tělese). */
function bowlPlan(p: ItemParams, y0: number, from: number) {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const len = d - y0;
  const side = Math.max(len - w * 0.52, len * 0.3);
  const outline = shapeAt(
    'dShape',
    [w, d - from, Math.max(y0 + side - from, 0), 2.2],
    w / 2,
    from,
    'outline',
  );
  const opening = shapeAt('superellipse', [w - 110, len - 165, 2.4], w / 2, y0 + 110 + (len - 165) / 2);
  const back = y0 + 55;
  const seat: SymbolShape[] = [seg((w - w * 0.94) / 2, back, (w + w * 0.94) / 2, back)];
  return { outline, opening, seat };
}

export const WC_WALL: ItemTemplate = builtinItemTemplate(
  {
    id: 'wcWall',
    name: 'WC závěsné',
    markPrefix: 'WC',
    ifcPredefined: 'TOILETPAN',
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 360, 320, 420),
      mmOf('depth', 'Vyložení', 530, 460, 720),
      mmOf('seat', 'Výška sedátka', 440, 380, 520),
      drainOf(220, 350),
      mmOf('plate', 'Splachování', 1000, 700, 1400),
      LID,
      yesNo('flush', 'Tlačítko splachování'),
    ],
    derived: [{ key: 'y0', formula: 0 }, ...BOWL, { key: 'low', formula: 'rim - 300' }],
    roles: [CERAMIC, SEAT, METAL],
    parts: [
      {
        ...{ id: 'misa', name: 'Mísa', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', smooth: true, rimFillet: 8, baseFillet: 24 },
          sections: [
            { at: 'low', contour: { dShape: ['width * 0.62', 'depth * 0.64', 'depth * 0.36', 2.1] } },
            { at: 'low + 95', contour: { dShape: ['width * 0.78', 'depth * 0.82', 'depth * 0.46', 2.1] } },
            { at: 'rim - 85', contour: { dShape: ['width * 0.95', 'depth * 0.96', 'side * 0.97', 2.2] } },
            { at: 'rim', contour: { dShape: ['width', 'depth', 'side', 2.2] } },
          ],
          hollow: PAN,
        },
        ...{ x: 'width / 2', y: 0, z: 0 },
      },
      ...seatParts(),
      {
        ...plate('deska', 'Tlačítko splachování', 'seat', 246, 164, 12, 8),
        ...{ x: 'width / 2', y: 0, z: 'plate' },
        when: 'flush',
      },
      ...[-1, 1].map((k): PartDef => ({
        ...plate(`tlacitko${k}`, 'Tlačítko', 'metal', k < 0 ? 128 : 78, 132, 4, 5),
        ...{ x: `width / 2 + ${k < 0 ? -45 : 65}`, y: 12, z: 'plate' },
        when: 'flush',
      })),
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'seat') }),
    plan: (p) => {
      const { outline, opening, seat } = bowlPlan(p, 0, 0);
      return { coarse: outline, medium: [...outline, ...opening], fine: [...outline, ...seat, ...opening] };
    },
  },
);
