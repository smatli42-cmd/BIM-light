// Zařizovací předměty (návrh Značky 2D kap. 13, Z3; převzato z J8): umyvadlo, WC, vana. Funkce zařizovací
// předmět (výkaz zařizovacích předmětů, IfcSanitaryTerminal). Půdorysná značka po podrobnostech; v pohledu
// a řezu tělesa a osa odpadu z parametru `drain` (item/drain-axis.ts), ne ze značky.
import type { Vec2 } from '../../geometry/index.ts';
import type { ItemShape, SymbolArc, SymbolLine, SymbolLineRole } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

const DRAIN = (def: number, max: number) =>
  ({ key: 'drain', label: 'Osa odpadu nad podlahou', default: def, min: 0, max, unit: 'mm' }) as const;

const loop = (points: readonly Vec2[], role: SymbolLineRole = 'outline'): SymbolLine => ({
  points,
  closed: true,
  role,
});

const circle = (x: number, y: number, r: number, role: SymbolLineRole): SymbolArc => ({
  kind: 'arc',
  center: { x, y },
  r,
  from: 0,
  to: 360,
  role,
});

/** Elipsa jako mnohoúhelník (24 vrcholů). */
function ellipse(cx: number, cy: number, rx: number, ry: number, n = 24): Vec2[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
}

const nums = (p: Parameters<ItemTemplate['build']>[0], keys: readonly string[]) => keys.map((k) => num(p, k));

export const WASHBASIN: ItemTemplate = {
  id: 'washbasin',
  name: 'Umyvadlo',
  markPrefix: 'U',
  ifcPredefined: 'WASHHANDBASIN',
  function: 'fixture',
  params: [
    { key: 'width', label: 'Šířka', default: 600, min: 300, max: 1200, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 450, min: 250, max: 650, unit: 'mm' },
    { key: 'rim', label: 'Horní hrana nad podlahou', default: 850, min: 500, max: 1100, unit: 'mm' },
    { key: 'bowl', label: 'Výška keramiky', default: 180, min: 80, max: 400, unit: 'mm' },
    DRAIN(550, 900),
  ],
  roles: [{ key: 'body', label: 'keramika' }],
  check: (p) =>
    num(p, 'bowl') >= num(p, 'rim')
      ? 'Umyvadlo: keramika musí být nižší než horní hrana'
      : num(p, 'drain') >= num(p, 'rim')
        ? 'Umyvadlo: osa odpadu musí být pod horní hranou'
        : null,
  build: (p): ItemShape => {
    const [w = 0, d = 0, rim = 0, bowl = 0] = nums(p, ['width', 'depth', 'rim', 'bowl']);
    const outline = rect(0, 0, w, d, 'outline');
    const basin = loop(ellipse(w / 2, d * 0.55, w * 0.38, d * 0.32), 'inner');
    const tap = circle(w / 2, d * 0.12, 20, 'inner');
    return {
      width: w,
      depth: d,
      height: rim,
      boxes: [box(0, 0, rim - bowl, w, d, bowl, 'body')],
      plan: { coarse: [outline], medium: [outline, basin], fine: [outline, basin, tap] },
    };
  },
};

export const WC: ItemTemplate = {
  id: 'wc',
  name: 'WC',
  markPrefix: 'WC',
  ifcPredefined: 'TOILETPAN',
  function: 'fixture',
  params: [
    { key: 'width', label: 'Šířka', default: 360, min: 300, max: 500, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 650, min: 450, max: 800, unit: 'mm' },
    { key: 'seat', label: 'Výška sedátka', default: 420, min: 300, max: 550, unit: 'mm' },
    { key: 'height', label: 'Výška nádržky', default: 800, min: 420, max: 1200, unit: 'mm' },
    DRAIN(180, 600),
  ],
  roles: [{ key: 'body', label: 'keramika' }],
  check: (p) =>
    num(p, 'seat') > num(p, 'height')
      ? 'WC: sedátko nesmí být nad nádržkou'
      : num(p, 'drain') >= num(p, 'height')
        ? 'WC: osa odpadu musí být pod nádržkou'
        : null,
  build: (p): ItemShape => {
    const [w = 0, d = 0, seat = 0, h = 0] = nums(p, ['width', 'depth', 'seat', 'height']);
    const tank = 180;
    const pan = ellipse(w / 2, tank + (d - tank) / 2, w / 2, (d - tank) / 2);
    const plan = [rect(0, 0, w, tank, 'outline'), loop(pan)];
    const ring = loop(ellipse(w / 2, tank + (d - tank) / 2, w * 0.32, (d - tank) * 0.36), 'inner');
    return {
      width: w,
      depth: d,
      height: h,
      boxes: [box(0, 0, 0, w, tank, h, 'body'), box(0, tank, 0, w, d - tank, seat, 'body')],
      plan: { coarse: plan, medium: [...plan, ring], fine: [...plan, ring] },
    };
  },
};

export const BATHTUB: ItemTemplate = {
  id: 'bathtub',
  name: 'Vana',
  markPrefix: 'VA',
  ifcPredefined: 'BATH',
  function: 'fixture',
  params: [
    { key: 'width', label: 'Délka', default: 1700, min: 1200, max: 2200, unit: 'mm' },
    { key: 'depth', label: 'Šířka', default: 750, min: 600, max: 1200, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 600, min: 400, max: 800, unit: 'mm' },
    DRAIN(100, 400),
  ],
  roles: [{ key: 'body', label: 'vana' }],
  check: (p) => (num(p, 'drain') >= num(p, 'height') ? 'Vana: osa odpadu musí být pod okrajem' : null),
  build: (p): ItemShape => {
    const [w = 0, d = 0, h = 0] = nums(p, ['width', 'depth', 'height']);
    const outline = rect(0, 0, w, d, 'outline');
    const inner = rect(60, 60, w - 120, d - 120, 'inner');
    const hole = circle(w - 200, d / 2, 30, 'inner');
    return {
      width: w,
      depth: d,
      height: h,
      boxes: [box(0, 0, 0, w, d, h, 'body')],
      plan: { coarse: [outline], medium: [outline, inner], fine: [outline, inner, hole] },
    };
  },
};
