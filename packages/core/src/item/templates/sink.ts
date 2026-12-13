// Šablona Dřez / umyvadlo do desky (E4e, navrh-editor-skrine 7.2 bod 4 – zatím provizorní, plné zařizovací
// předměty přijdou po nábytku): lem na horním líci desky a vana pod ním. Typ nese výřez menší než lem
// (rozměr výřezu = údaj typu, Rozhodl Code 7.5 / 4); předmět ho udělá v desce, na které leží.
import type { CutoutSpec } from '../../cutout/types.ts';
import type { ItemParams, ItemShape, SymbolShape } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

/** Lem leží na desce: výřez je o 2 × LIP menší než obrys (běžně 15–25 mm na stranu). */
const LIP = 20;
const RIM = 10;
const BOWL_INSET = 40;
const DRAIN = 45;

function plan(p: ItemParams): ItemShape['plan'] {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = [rect(0, 0, w, d, 'outline')];
  const bowl = rect(BOWL_INSET, BOWL_INSET, w - 2 * BOWL_INSET, d - 2 * BOWL_INSET);
  const drain: SymbolShape = {
    kind: 'arc',
    center: { x: w / 2, y: d / 2 },
    r: DRAIN / 2,
    from: 0,
    to: 360,
    role: 'inner',
  };
  return { coarse: outline, medium: [...outline, bowl], fine: [...outline, bowl, drain] };
}

/** Výchozí výřez typu podle rozměrů: obdélník o lem menší, zaoblení 10, střed v půli hloubky. */
export function sinkCutout(p: ItemParams): CutoutSpec {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  return {
    shape: 'rect',
    width: w - 2 * LIP,
    depth: d - 2 * LIP,
    radius: 10,
    offset: d / 2,
    below: num(p, 'bowl'),
  };
}

export const SINK: ItemTemplate = {
  id: 'sink',
  name: 'Dřez / umyvadlo do desky',
  markPrefix: 'DŘ',
  ifcPredefined: 'SINK',
  kind: 'fixture',
  params: [
    { key: 'width', label: 'Šířka', default: 600, min: 300, max: 1200, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 500, min: 300, max: 650, unit: 'mm' },
    { key: 'bowl', label: 'Hloubka vany', default: 180, min: 80, max: 300, unit: 'mm' },
  ],
  roles: [{ key: 'body', label: 'tělo' }],
  check: () => null,
  cutout: sinkCutout,
  build: (p): ItemShape => {
    const [w, d, b] = [num(p, 'width'), num(p, 'depth'), num(p, 'bowl')];
    const iw = w - 2 * BOWL_INSET;
    const id = d - 2 * BOWL_INSET;
    return {
      width: w,
      depth: d,
      height: b + RIM,
      boxes: [box(0, 0, b, w, d, RIM, 'body'), box(BOWL_INSET, BOWL_INSET, 0, iw, id, b, 'body')],
      plan: plan(p),
    };
  },
};
