// Šablony Konferenční stolek a Psací stůl (návrh volného nábytku 4.3 / 4.4): deska na čtyřech nohách, psací
// stůl volitelně s kontejnerem zásuvek vpravo. Půdorys: hrubá = obrys desky, střední = + nohy / kontejner
// čárkovaně, jemná = + tloušťka hrany desky (u psacího stolu i dělení zásuvek čárkovaně).
import type { ItemBox, ItemParams, ItemShape, SymbolLine } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

const LEG = 50;
const EDGE = 20;
const CONTAINER = 400;

const corners = (w: number, d: number) =>
  [
    [0, 0],
    [w - LEG, 0],
    [0, d - LEG],
    [w - LEG, d - LEG],
  ] as const;

function boxes(p: ItemParams, drawers: boolean): ItemBox[] {
  const [w, d, h, t] = [num(p, 'width'), num(p, 'depth'), num(p, 'height'), num(p, 'top')];
  const legs = corners(w, d).map(([x, y]) => box(x, y, 0, LEG, LEG, h - t, 'base'));
  const cont = drawers ? [box(w - CONTAINER - LEG, 50, 0, CONTAINER, d - 100, h - t - 20, 'base')] : [];
  return [...legs, ...cont, box(0, 0, h - t, w, d, t, 'top')];
}

function plan(p: ItemParams, drawers: boolean) {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const top = rect(0, 0, w, d, 'outline');
  const legs = corners(w, d).map(([x, y]) => rect(x, y, LEG, LEG, 'hidden'));
  const cx = w - CONTAINER - LEG;
  const cont: SymbolLine[] = drawers ? [rect(cx, 50, CONTAINER, d - 100, 'hidden')] : [];
  const splits = drawers ? [seg(cx, d / 2, cx + CONTAINER, d / 2, 'hidden')] : [];
  const edge = rect(EDGE, EDGE, w - 2 * EDGE, d - 2 * EDGE);
  return { coarse: [top], medium: [top, ...legs, ...cont], fine: [top, edge, ...legs, ...cont, ...splits] };
}

const shape = (p: ItemParams, drawers: boolean): ItemShape => ({
  width: num(p, 'width'),
  depth: num(p, 'depth'),
  height: num(p, 'height'),
  boxes: boxes(p, drawers),
  plan: plan(p, drawers),
});

const ROLES = [
  { key: 'top', label: 'deska', material: 'wood' },
  { key: 'base', label: 'podnož', material: 'wood' },
];

export const COFFEE_TABLE: ItemTemplate = {
  id: 'coffeeTable',
  name: 'Konferenční stolek',
  markPrefix: 'KS',
  ifcPredefined: 'TABLE',
  params: [
    { key: 'width', label: 'Délka', default: 1000, min: 400, max: 2000, unit: 'mm' },
    { key: 'depth', label: 'Šířka', default: 600, min: 300, max: 1200, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 400, min: 250, max: 600, unit: 'mm' },
    { key: 'top', label: 'Tloušťka desky', default: 30, min: 12, max: 100, unit: 'mm' },
  ],
  roles: ROLES,
  check: (p) => (num(p, 'top') + 100 > num(p, 'height') ? 'Konferenční stolek: deska je moc tlustá' : null),
  build: (p) => shape(p, false),
};

export const DESK: ItemTemplate = {
  id: 'desk',
  name: 'Psací stůl',
  markPrefix: 'PS',
  ifcPredefined: 'DESK',
  params: [
    { key: 'width', label: 'Délka', default: 1400, min: 800, max: 2400, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 700, min: 500, max: 1000, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 740, min: 600, max: 1100, unit: 'mm' },
    { key: 'top', label: 'Tloušťka desky', default: 25, min: 12, max: 60, unit: 'mm' },
    { key: 'drawers', label: 'Kontejner zásuvek', default: true },
  ],
  roles: ROLES,
  check: (p) =>
    p['drawers'] && num(p, 'width') < CONTAINER + 2 * LEG + 500
      ? 'Psací stůl: s kontejnerem zásuvek musí být aspoň 1000 mm dlouhý'
      : null,
  build: (p) => shape(p, !!p['drawers']),
};
