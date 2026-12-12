// Šablona Křeslo (návrh volného nábytku 4.3 / 4.4): čalouněné křeslo – opěradlo, područky, sedák, nožky.
// Půdorys: hrubá = obrys, střední = sedák, opěradlo, područky, jemná = + polštář sedáku (odsazení 30) a šev.
import type { ItemBox, ItemParams, ItemShape, SymbolLine } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

const FOOT = 100;
const CUSHION = 30;

function boxes(p: ItemParams): ItemBox[] {
  const [w, d, h, s, a, b] = [
    num(p, 'width'),
    num(p, 'depth'),
    num(p, 'height'),
    num(p, 'seat'),
    num(p, 'armWidth'),
    num(p, 'back'),
  ];
  const armH = h - 200;
  const feet = [
    [30, 30],
    [w - 70, 30],
    [30, d - 70],
    [w - 70, d - 70],
  ].map(([x, y]) => box(x as number, y as number, 0, 40, 40, FOOT, 'legs'));
  return [
    ...feet,
    box(a, b, FOOT, w - 2 * a, d - b, s - FOOT, 'upholstery'),
    box(0, 0, FOOT, w, b, h - FOOT, 'upholstery'),
    box(0, b, FOOT, a, d - b, armH - FOOT, 'upholstery'),
    box(w - a, b, FOOT, a, d - b, armH - FOOT, 'upholstery'),
  ];
}

function plan(p: ItemParams) {
  const [w, d, a, b] = [num(p, 'width'), num(p, 'depth'), num(p, 'armWidth'), num(p, 'back')];
  const outline = rect(0, 0, w, d, 'outline');
  const medium: SymbolLine[] = [outline, rect(0, 0, w, b), rect(0, b, a, d - b), rect(w - a, b, a, d - b)];
  const pillow = rect(a + CUSHION, b + CUSHION, w - 2 * a - 2 * CUSHION, d - b - 2 * CUSHION);
  const seam = seg(a + CUSHION, d - 120, w - a - CUSHION, d - 120);
  return { coarse: [outline], medium, fine: [...medium, pillow, seam] };
}

export const ARMCHAIR: ItemTemplate = {
  id: 'armchair',
  name: 'Křeslo',
  markPrefix: 'K',
  ifcPredefined: 'CHAIR',
  params: [
    { key: 'width', label: 'Šířka', default: 800, min: 550, max: 1300, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 850, min: 600, max: 1200, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 800, min: 600, max: 1200, unit: 'mm' },
    { key: 'seat', label: 'Výška sedu', default: 420, min: 300, max: 550, unit: 'mm' },
    { key: 'armWidth', label: 'Šířka područky', default: 150, min: 50, max: 300, unit: 'mm' },
    { key: 'back', label: 'Hloubka opěradla', default: 180, min: 80, max: 350, unit: 'mm' },
  ],
  roles: [
    { key: 'upholstery', label: 'čalounění' },
    { key: 'legs', label: 'nohy', material: 'wood' },
  ],
  check: (p) => {
    if (num(p, 'width') - 2 * num(p, 'armWidth') < 400)
      return 'Křeslo: sedák mezi područkami užší než 400 mm';
    if (num(p, 'back') + 350 > num(p, 'depth')) return 'Křeslo: na sedák zbývá méně než 350 mm hloubky';
    return num(p, 'seat') + 200 > num(p, 'height')
      ? 'Křeslo: výška sedu musí být aspoň o 200 mm nižší než výška'
      : null;
  },
  build: (p): ItemShape => ({
    width: num(p, 'width'),
    depth: num(p, 'depth'),
    height: num(p, 'height'),
    boxes: boxes(p),
    plan: plan(p),
  }),
};
