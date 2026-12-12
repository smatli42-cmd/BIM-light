// Šablona Židle (návrh volného nábytku 4.3 / 4.4): sedák, opěradlo, nohy, područky volitelně. Půdorys:
// hrubá = obrys, střední = + opěradlo, jemná = + područky a nohy pod sedákem čárkovaně.
import type { ItemBox, SymbolLine, ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

const LEG = 40;
const SEAT_T = 40;
const BACK = 60;
const ARM = 50;
const ARM_H = 220;

function boxes(p: ItemParams): ItemBox[] {
  const [w, d, h, s] = [num(p, 'width'), num(p, 'depth'), num(p, 'height'), num(p, 'seat')];
  const legH = s - SEAT_T;
  const legs = [
    [0, 0],
    [w - LEG, 0],
    [0, d - LEG],
    [w - LEG, d - LEG],
  ].map(([x, y]) => box(x as number, y as number, 0, LEG, LEG, legH, 'frame'));
  const arms = p['arms']
    ? [box(0, BACK, s, ARM, d - BACK, ARM_H, 'frame'), box(w - ARM, BACK, s, ARM, d - BACK, ARM_H, 'frame')]
    : [];
  return [...legs, box(0, 0, legH, w, d, SEAT_T, 'seat'), box(0, 0, s, w, BACK, h - s, 'frame'), ...arms];
}

function plan(p: ItemParams) {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = [rect(0, 0, w, d, 'outline')];
  const back = rect(0, 0, w, BACK);
  const arms = p['arms'] ? [rect(0, BACK, ARM, d - BACK), rect(w - ARM, BACK, ARM, d - BACK)] : [];
  const legs = [
    [0, 0],
    [w - LEG, 0],
    [0, d - LEG],
    [w - LEG, d - LEG],
  ].map(([x, y]) => rect(x as number, y as number, LEG, LEG, 'hidden'));
  return { coarse: outline, medium: [...outline, back], fine: [...outline, back, ...arms, ...legs] };
}

/** Zepředu (x = šířka) a z boku (x = hloubka od zad); y = výška. */
function elevation(p: ItemParams, side: boolean) {
  const [w, d, h, s] = [num(p, 'width'), num(p, 'depth'), num(p, 'height'), num(p, 'seat')];
  const len = side ? d : w;
  const legs: SymbolLine[] = [rect(0, 0, LEG, s - SEAT_T), rect(len - LEG, 0, LEG, s - SEAT_T)];
  const seat = rect(0, s - SEAT_T, len, SEAT_T);
  const back = side ? rect(0, s, BACK, h - s) : rect(0, s, w, h - s);
  const arms: SymbolLine[] = !p['arms']
    ? []
    : side
      ? [rect(BACK, s, d - BACK, ARM_H)]
      : [rect(0, s, ARM, ARM_H), rect(w - ARM, s, ARM, ARM_H)];
  const outline = side
    ? [
        {
          points: [
            { x: 0, y: 0 },
            { x: d, y: 0 },
            { x: d, y: s },
            { x: BACK, y: s },
            { x: BACK, y: h },
            { x: 0, y: h },
          ],
          closed: true,
          role: 'outline' as const,
        },
      ]
    : [rect(0, 0, w, h, 'outline')];
  return { coarse: outline, medium: [...legs, seat, back], fine: [...legs, seat, back, ...arms] };
}

export const CHAIR: ItemTemplate = {
  id: 'chair',
  name: 'Židle',
  markPrefix: 'Ž',
  ifcPredefined: 'CHAIR',
  params: [
    { key: 'width', label: 'Šířka', default: 450, min: 350, max: 700, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 520, min: 350, max: 700, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 850, min: 600, max: 1200, unit: 'mm' },
    { key: 'seat', label: 'Výška sedu', default: 450, min: 350, max: 650, unit: 'mm' },
    { key: 'arms', label: 'Područky', default: false },
  ],
  roles: [
    { key: 'seat', label: 'sedák', material: 'wood' },
    { key: 'frame', label: 'rám', material: 'wood' },
  ],
  check: (p) => {
    if (num(p, 'seat') + 150 > num(p, 'height'))
      return 'Židle: výška sedu musí být aspoň o 150 mm nižší než výška';
    return p['arms'] && num(p, 'seat') + ARM_H > num(p, 'height')
      ? `Židle: područky (${ARM_H} mm nad sedem) přesahují výšku židle`
      : null;
  },
  build: (p): ItemShape => ({
    width: num(p, 'width'),
    depth: num(p, 'depth'),
    height: num(p, 'height'),
    boxes: boxes(p),
    plan: plan(p),
    front: elevation(p, false),
    side: elevation(p, true),
  }),
};
