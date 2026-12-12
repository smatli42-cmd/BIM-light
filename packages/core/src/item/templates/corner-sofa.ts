// Šablona Pohovka rohová s lehátkem (návrh volného nábytku 4.3 / 4.4): opěradlo po celé šířce, sedací část
// hloubky `depth`, lehátko vlevo (vpravo = zrcadlení kusu) do hloubky `chaiseDepth`, područka na druhém konci
// volitelně. Půdorys: hrubá = obrys tvaru L, střední = + opěradlo, područka, hranice lehátka, jemná = + dělení
// sedáků, polštáře a přehyb lehátka.
import type { ItemBox, ItemParams, ItemShape, SymbolLine } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

const FOOT = 100;
const CUSHION = 30;

const dims = (p: ItemParams) => {
  const [w, d, cd, cw, b] = [
    num(p, 'width'),
    num(p, 'depth'),
    num(p, 'chaiseDepth'),
    num(p, 'chaiseWidth'),
    num(p, 'back'),
  ];
  const arm = num(p, 'arms') ? num(p, 'armWidth') : 0;
  return { w, d, cd, cw, b, arm, inner: w - cw - arm };
};

function boxes(p: ItemParams): ItemBox[] {
  const { w, d, cd, cw, b, arm, inner } = dims(p);
  const [h, s] = [num(p, 'height'), num(p, 'seat')];
  const feet = [
    [40, 40],
    [w - 80, 40],
    [40, cd - 80],
    [cw - 80, cd - 80],
    [w - 80, d - 80],
  ].map(([x, y]) => box(x as number, y as number, 0, 40, 40, FOOT, 'legs'));
  return [
    ...feet,
    box(0, 0, FOOT, w, b, h - FOOT, 'upholstery'),
    box(0, b, FOOT, cw, cd - b, s - FOOT, 'upholstery'),
    box(cw, b, FOOT, inner, d - b, s - FOOT, 'upholstery'),
    ...(arm ? [box(w - arm, b, FOOT, arm, d - b, h - 200 - FOOT, 'upholstery')] : []),
  ];
}

function plan(p: ItemParams) {
  const { w, d, cd, cw, b, arm, inner } = dims(p);
  const n = num(p, 'seats');
  const outline: SymbolLine = {
    points: [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: d },
      { x: cw, y: d },
      { x: cw, y: cd },
      { x: 0, y: cd },
    ],
    closed: true,
    role: 'outline',
  };
  const medium: SymbolLine[] = [
    outline,
    seg(0, b, w - arm, b),
    seg(cw, b, cw, d),
    ...(arm ? [rect(w - arm, 0, arm, d)] : []),
  ];
  const step = inner / n;
  const splits = Array.from({ length: n - 1 }, (_, i) => seg(cw + step * (i + 1), b, cw + step * (i + 1), d));
  const pillows = Array.from({ length: n + 1 }, (_, i) => {
    const [x, wd] = i === 0 ? [0, cw] : [cw + step * (i - 1), step];
    return rect(x + CUSHION, b + CUSHION, wd - 2 * CUSHION, 160);
  });
  const fold = seg(0, cd - 250, 250, cd, 'inner');
  return { coarse: [outline], medium, fine: [...medium, ...splits, ...pillows, fold] };
}

export const CORNER_SOFA: ItemTemplate = {
  id: 'cornerSofa',
  name: 'Pohovka rohová',
  markPrefix: 'P',
  ifcPredefined: 'SOFA',
  params: [
    { key: 'width', label: 'Šířka', default: 2600, min: 1600, max: 4500, unit: 'mm' },
    { key: 'depth', label: 'Hloubka sedu', default: 900, min: 700, max: 1200, unit: 'mm' },
    { key: 'chaiseDepth', label: 'Délka lehátka', default: 1800, min: 1200, max: 2400, unit: 'mm' },
    { key: 'chaiseWidth', label: 'Šířka lehátka', default: 900, min: 600, max: 1200, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 800, min: 600, max: 1100, unit: 'mm' },
    { key: 'seat', label: 'Výška sedu', default: 420, min: 300, max: 550, unit: 'mm' },
    { key: 'back', label: 'Hloubka opěradla', default: 200, min: 100, max: 400, unit: 'mm' },
    { key: 'arms', label: 'Područka', default: 1, min: 0, max: 1, unit: 'ks' },
    { key: 'armWidth', label: 'Šířka područky', default: 200, min: 60, max: 400, unit: 'mm' },
    { key: 'seats', label: 'Počet sedáků', default: 2, min: 1, max: 4, unit: 'ks' },
  ],
  roles: [
    { key: 'upholstery', label: 'čalounění' },
    { key: 'legs', label: 'nohy', material: 'wood' },
  ],
  check: (p) => {
    const { d, cd, b, inner } = dims(p);
    if (cd < d + 300) return 'Pohovka rohová: lehátko musí být aspoň o 300 mm delší než hloubka sedu';
    if (b + 300 > d) return 'Pohovka rohová: na sedák zbývá méně než 300 mm hloubky';
    if (num(p, 'seat') + 200 > num(p, 'height'))
      return 'Pohovka rohová: výška sedu musí být aspoň o 200 mm nižší (područka)';
    return inner / num(p, 'seats') < 400
      ? 'Pohovka rohová: sedák užší než 400 mm – ubrat sedáky nebo rozšířit'
      : null;
  },
  build: (p): ItemShape => ({
    width: num(p, 'width'),
    depth: num(p, 'chaiseDepth'),
    height: num(p, 'height'),
    boxes: boxes(p),
    plan: plan(p),
  }),
};
