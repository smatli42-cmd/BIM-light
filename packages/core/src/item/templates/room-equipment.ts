// Vybavení místnosti, které stojí u nábytku (mezery recepce 3, bod 5): deskový radiátor a kancelářská
// tiskárna. Radiátor = zařizovací předmět (IFC IfcSpaceHeater.RADIATOR): těleso na konzolách s mezerou od
// stěny, spodek 150 mm nad podlahou. Tiskárna = doplněk (IfcCommunicationsAppliance.PRINTER): kvádr s
// výstupní přihrádkou na čele. Rozměry jsou obecné výchozí, kus si je nese sám.
import type { ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

function radiatorPlan(p: ItemParams): ItemShape['plan'] {
  const [w, d, gap] = [num(p, 'width'), num(p, 'depth'), num(p, 'gap')];
  const body = rect(0, gap, w, d, 'outline');
  const panels = seg(0, gap + d / 2, w, gap + d / 2);
  return { coarse: [body], medium: [body, panels], fine: [body, panels] };
}

export const RADIATOR: ItemTemplate = {
  id: 'radiator',
  name: 'Radiátor deskový',
  markPrefix: 'RA',
  ifcPredefined: 'RADIATOR',
  ifcClass: 'IfcSpaceHeater',
  function: 'fixture',
  elevation: 150,
  params: [
    { key: 'width', label: 'Délka', default: 1000, min: 400, max: 3000, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 600, min: 200, max: 2000, unit: 'mm' },
    { key: 'depth', label: 'Hloubka tělesa', default: 100, min: 40, max: 200, unit: 'mm' },
    { key: 'gap', label: 'Odstup od stěny', default: 40, min: 0, max: 150, unit: 'mm' },
  ],
  roles: [{ key: 'body', label: 'těleso' }],
  check: () => null,
  build: (p): ItemShape => {
    const [w, h, d, gap] = [num(p, 'width'), num(p, 'height'), num(p, 'depth'), num(p, 'gap')];
    return {
      width: w,
      depth: gap + d,
      height: h,
      boxes: [box(0, gap, 0, w, d, h, 'body')],
      plan: radiatorPlan(p),
    };
  },
};

/** Výstupní přihrádka tiskárny: hloubka od čela a výška nad spodkem jako podíl výšky. */
const TRAY = 0.25;

export const PRINTER: ItemTemplate = {
  id: 'printer',
  name: 'Tiskárna kancelářská',
  markPrefix: 'TI',
  ifcPredefined: 'PRINTER',
  ifcClass: 'IfcCommunicationsAppliance',
  function: 'accessory',
  params: [
    { key: 'width', label: 'Šířka', default: 450, min: 250, max: 800, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 420, min: 250, max: 800, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 380, min: 150, max: 1300, unit: 'mm' },
  ],
  roles: [{ key: 'body', label: 'tělo' }],
  check: () => null,
  build: (p): ItemShape => {
    const [w, d, h] = [num(p, 'width'), num(p, 'depth'), num(p, 'height')];
    const tray = d * TRAY;
    const outline = rect(0, 0, w, d, 'outline');
    const face = seg(0, d - tray, w, d - tray);
    return {
      width: w,
      depth: d,
      height: h,
      boxes: [box(0, 0, 0, w, d - tray, h, 'body'), box(0, d - tray, 0, w, tray, h * 0.6, 'body')],
      plan: { coarse: [outline], medium: [outline, face], fine: [outline, face] },
    };
  },
};
