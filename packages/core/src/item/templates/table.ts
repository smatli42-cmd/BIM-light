// Šablona Stůl (návrh volného nábytku 4.3 / 4.4): deska, 4 nohy nebo podnož, židle kolem jako součást značky
// (Rozhodl Code 5 – nejsou to samostatné předměty). Půdorys: hrubá = deska, střední = + židle (obrys),
// jemná = + nohy / podnož čárkovaně a židle s opěradlem.
import type { ItemBox, SymbolLine, ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

const LEG = 60;
/** Značka židle u stolu: 450 × 450, pod desku zasunutá o 100, opěradlo 60. */
const CH = 450;
const TUCK = 100;
const CH_BACK = 60;

function boxes(p: ItemParams): ItemBox[] {
  const [w, d, h, t] = [num(p, 'width'), num(p, 'depth'), num(p, 'height'), num(p, 'top')];
  const top = box(0, 0, h - t, w, d, t, 'top');
  if (p['legs'] === 'pedestal')
    return [
      box(w / 2 - 300, d / 2 - 250, 0, 600, 500, 20, 'base'),
      box(w / 2 - 50, d / 2 - 50, 20, 100, 100, h - t - 20, 'base'),
      top,
    ];
  const legs = [
    [0, 0],
    [w - LEG, 0],
    [0, d - LEG],
    [w - LEG, d - LEG],
  ].map(([x, y]) => box(x as number, y as number, 0, LEG, LEG, h - t, 'base'));
  return [...legs, top];
}

/** Židle podél delších stran: vpředu ⌈n/2⌉, vzadu ⌊n/2⌋, stejně rozložené. */
function chairs(p: ItemParams, fine: boolean): SymbolLine[] {
  const [w, d, n] = [num(p, 'width'), num(p, 'depth'), num(p, 'chairs')];
  const row = (count: number, front: boolean): SymbolLine[] =>
    Array.from({ length: count }, (_, i) => {
      const x = (w * (i + 0.5)) / count - CH / 2;
      const y = front ? d - TUCK : TUCK - CH;
      const back = front ? rect(x, y + CH - CH_BACK, CH, CH_BACK) : rect(x, y, CH, CH_BACK);
      return fine ? [rect(x, y, CH, CH), back] : [rect(x, y, CH, CH)];
    }).flat();
  return [...row(Math.ceil(n / 2), true), ...row(Math.floor(n / 2), false)];
}

function plan(p: ItemParams) {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const top = rect(0, 0, w, d, 'outline');
  const base =
    p['legs'] === 'pedestal'
      ? [rect(w / 2 - 300, d / 2 - 250, 600, 500, 'hidden')]
      : [
          [0, 0],
          [w - LEG, 0],
          [0, d - LEG],
          [w - LEG, d - LEG],
        ].map(([x, y]) => rect(x as number, y as number, LEG, LEG, 'hidden'));
  return { coarse: [top], medium: [top, ...chairs(p, false)], fine: [top, ...base, ...chairs(p, true)] };
}

function elevation(p: ItemParams, side: boolean) {
  const [h, t] = [num(p, 'height'), num(p, 'top')];
  const len = num(p, side ? 'depth' : 'width');
  const top = rect(0, h - t, len, t);
  const legs =
    p['legs'] === 'pedestal'
      ? [rect(len / 2 - 50, 20, 100, h - t - 20), rect(len / 2 - (side ? 250 : 300), 0, side ? 500 : 600, 20)]
      : [rect(0, 0, LEG, h - t), rect(len - LEG, 0, LEG, h - t)];
  return { coarse: [rect(0, 0, len, h, 'outline')], medium: [top, ...legs], fine: [top, ...legs] };
}

export const TABLE: ItemTemplate = {
  id: 'table',
  name: 'Stůl',
  markPrefix: 'S',
  ifcPredefined: 'TABLE',
  params: [
    { key: 'width', label: 'Délka', default: 1600, min: 600, max: 4000, unit: 'mm' },
    { key: 'depth', label: 'Šířka', default: 900, min: 500, max: 1500, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 750, min: 400, max: 1100, unit: 'mm' },
    { key: 'top', label: 'Tloušťka desky', default: 30, min: 12, max: 100, unit: 'mm' },
    { key: 'legs', label: 'Nohy', default: 'four', options: ['four', 'pedestal'] },
    { key: 'chairs', label: 'Židle kolem', default: 4, min: 0, max: 8, unit: 'ks' },
  ],
  roles: [
    { key: 'top', label: 'deska', material: 'wood' },
    { key: 'base', label: 'podnož', material: 'wood' },
  ],
  check: (p) => {
    const perSide = Math.ceil(num(p, 'chairs') / 2);
    return perSide * CH > num(p, 'width') + 1
      ? `Stůl: ${num(p, 'chairs')} židlí se k délce ${num(p, 'width')} mm nevejde (${perSide} × ${CH} mm na stranu)`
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
