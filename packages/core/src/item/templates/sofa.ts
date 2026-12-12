// Šablona Pohovka rovná (návrh volného nábytku 4.3 / 4.4): opěradlo, sedáky, područky 0 / 1 / 2 (jedna =
// vlevo, zrcadlením vpravo), nožky. Půdorys: hrubá = obrys, střední = opěradlo a područky, jemná = + dělení
// sedáků a opěrné polštáře.
import type { ItemBox, SymbolLine, ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

const FOOT = 100;
const CUSHION = 30;

/** Rozměry: šířka sedací části mezi područkami a poloha levého kraje sedáků. */
function layout(p: ItemParams) {
  const [w, arm, n] = [num(p, 'width'), num(p, 'armWidth'), num(p, 'arms')];
  const left = n >= 1 ? arm : 0;
  const right = n >= 2 ? arm : 0;
  return { left, inner: w - left - right, right };
}

function boxes(p: ItemParams): ItemBox[] {
  const [w, d, h, s, b] = [
    num(p, 'width'),
    num(p, 'depth'),
    num(p, 'height'),
    num(p, 'seat'),
    num(p, 'back'),
  ];
  const { left, inner, right } = layout(p);
  const arms = [
    ...(left ? [box(0, 0, FOOT, left, d, h - 200 - FOOT, 'upholstery')] : []),
    ...(right ? [box(w - right, 0, FOOT, right, d, h - 200 - FOOT, 'upholstery')] : []),
  ];
  const feet = [
    [40, 40],
    [w - 80, 40],
    [40, d - 80],
    [w - 80, d - 80],
  ].map(([x, y]) => box(x as number, y as number, 0, 40, 40, FOOT, 'legs'));
  return [
    ...feet,
    box(left, b, FOOT, inner, d - b, s - FOOT, 'upholstery'),
    box(left, 0, FOOT, inner, b, h - FOOT, 'upholstery'),
    ...arms,
  ];
}

function plan(p: ItemParams) {
  const [w, d, b, n] = [num(p, 'width'), num(p, 'depth'), num(p, 'back'), num(p, 'seats')];
  const { left, inner, right } = layout(p);
  const outline = rect(0, 0, w, d, 'outline');
  const medium: SymbolLine[] = [
    outline,
    rect(left, 0, inner, b),
    ...(left ? [rect(0, 0, left, d)] : []),
    ...(right ? [rect(w - right, 0, right, d)] : []),
  ];
  const step = inner / n;
  const splits = Array.from({ length: n - 1 }, (_, i) =>
    seg(left + step * (i + 1), b, left + step * (i + 1), d),
  );
  const pillows = Array.from({ length: n }, (_, i) =>
    rect(left + step * i + CUSHION, b + CUSHION, step - 2 * CUSHION, 160),
  );
  return { coarse: [outline], medium, fine: [...medium, ...splits, ...pillows] };
}

function front(p: ItemParams) {
  const [w, h, s, n] = [num(p, 'width'), num(p, 'height'), num(p, 'seat'), num(p, 'seats')];
  const { left, inner, right } = layout(p);
  const armTop = h - 200;
  const parts: SymbolLine[] = [
    rect(left, FOOT, inner, s - FOOT),
    rect(left, s, inner, h - s),
    ...(left ? [rect(0, FOOT, left, armTop - FOOT)] : []),
    ...(right ? [rect(w - right, FOOT, right, armTop - FOOT)] : []),
    rect(40, 0, 40, FOOT),
    rect(w - 80, 0, 40, FOOT),
  ];
  const step = inner / n;
  const splits = Array.from({ length: n - 1 }, (_, i) =>
    seg(left + step * (i + 1), FOOT, left + step * (i + 1), h),
  );
  return { coarse: [rect(0, 0, w, h, 'outline')], medium: parts, fine: [...parts, ...splits] };
}

function side(p: ItemParams) {
  const [d, h, s, b, n] = [num(p, 'depth'), num(p, 'height'), num(p, 'seat'), num(p, 'back'), num(p, 'arms')];
  const profile: SymbolLine = {
    points: [
      { x: 0, y: FOOT },
      { x: d, y: FOOT },
      { x: d, y: s },
      { x: b, y: s },
      { x: b, y: h },
      { x: 0, y: h },
    ],
    closed: true,
    role: 'outline',
  };
  const arm = n ? [rect(0, FOOT, d, h - 200 - FOOT)] : [];
  const feet = [rect(40, 0, 40, FOOT), rect(d - 80, 0, 40, FOOT)];
  return { coarse: [profile], medium: [profile, ...arm, ...feet], fine: [profile, ...arm, ...feet] };
}

export const SOFA: ItemTemplate = {
  id: 'sofa',
  name: 'Pohovka rovná',
  markPrefix: 'P',
  ifcPredefined: 'SOFA',
  params: [
    { key: 'width', label: 'Šířka', default: 2000, min: 1000, max: 4000, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 900, min: 600, max: 1300, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 800, min: 600, max: 1100, unit: 'mm' },
    { key: 'seat', label: 'Výška sedu', default: 420, min: 300, max: 550, unit: 'mm' },
    { key: 'back', label: 'Hloubka opěradla', default: 200, min: 100, max: 400, unit: 'mm' },
    { key: 'arms', label: 'Područky', default: 2, min: 0, max: 2, unit: 'ks' },
    { key: 'armWidth', label: 'Šířka područky', default: 200, min: 60, max: 400, unit: 'mm' },
    { key: 'seats', label: 'Počet sedáků', default: 3, min: 1, max: 4, unit: 'ks' },
  ],
  roles: [
    { key: 'upholstery', label: 'čalounění' },
    { key: 'legs', label: 'nohy', material: 'wood' },
  ],
  check: (p) => {
    if (num(p, 'back') + 300 > num(p, 'depth')) return 'Pohovka: na sedák zbývá méně než 300 mm hloubky';
    if (num(p, 'seat') + 150 > num(p, 'height')) return 'Pohovka: výška sedu musí být aspoň o 150 mm nižší';
    return layout(p).inner / num(p, 'seats') < 400 ? 'Pohovka: sedák užší než 400 mm – ubrat sedáky' : null;
  },
  build: (p): ItemShape => ({
    width: num(p, 'width'),
    depth: num(p, 'depth'),
    height: num(p, 'height'),
    boxes: boxes(p),
    plan: plan(p),
    front: front(p),
    side: side(p),
  }),
};
