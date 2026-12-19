// Úchytky čel jako předměty (navrh-jednotny-predmet, etapa J5; dříve kvádry v cabinet/handles.ts): madlo,
// knoflík a úchytková lišta jsou vestavěné šablony; na čele je drží pravidlo pole čel `{ typeId, … }`
// (cabinet/handles.ts), kus se neukládá. Model leží na ploše čela: x = šířka, y = délka po čele,
// z = odstup od líce čela (počátek = plocha uložení, návrh 3.1). Rozměry jako dosavadní kvádry (E3).
import type { ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

/** Odstup madla a knoflíku od líce čela (mm). */
export const HANDLE_DEPTH = 28;
/** Průřez madla (mm). */
const BAR = 12;
/** Výška a odstup úchytkové lišty (mm). */
const LIP = 20;

/** Kvádr úchytky s obrysem ve značce. */
function oneBox(w: number, d: number, h: number, role: string): ItemShape {
  const o = [rect(0, 0, w, d, 'outline')];
  return {
    width: w,
    depth: d,
    height: h,
    boxes: [box(0, 0, 0, w, d, h, role)],
    plan: { coarse: o, medium: o, fine: o },
  };
}

export const HANDLE_BAR: ItemTemplate = {
  id: 'handleBar',
  name: 'Madlo',
  markPrefix: 'U',
  ifcPredefined: 'USERDEFINED',
  ifcClass: 'IfcDiscreteAccessory',
  kind: 'accessory',
  front: true,
  params: [{ key: 'length', label: 'Rozteč', default: 160, min: 32, max: 1200, unit: 'mm' }],
  roles: [{ key: 'body', label: 'madlo' }],
  check: () => null,
  // Délka madla = rozteč + 2 průřezy (konce za šrouby).
  build: (p: ItemParams) => oneBox(BAR, num(p, 'length') + 2 * BAR, HANDLE_DEPTH, 'body'),
};

export const HANDLE_KNOB: ItemTemplate = {
  id: 'handleKnob',
  name: 'Knoflík',
  markPrefix: 'U',
  ifcPredefined: 'USERDEFINED',
  ifcClass: 'IfcDiscreteAccessory',
  kind: 'accessory',
  front: true,
  params: [{ key: 'diameter', label: 'Průměr', default: 30, min: 10, max: 100, unit: 'mm' }],
  roles: [{ key: 'body', label: 'knoflík' }],
  check: () => null,
  build: (p: ItemParams) => {
    const d = num(p, 'diameter');
    return oneBox(d, d, HANDLE_DEPTH, 'body');
  },
};

export const HANDLE_EDGE: ItemTemplate = {
  id: 'handleEdge',
  name: 'Úchytková lišta',
  markPrefix: 'U',
  ifcPredefined: 'USERDEFINED',
  ifcClass: 'IfcDiscreteAccessory',
  kind: 'accessory',
  front: true,
  params: [{ key: 'length', label: 'Délka (0 = celá hrana)', default: 0, min: 0, max: 3000, unit: 'mm' }],
  roles: [{ key: 'body', label: 'lišta' }],
  check: () => null,
  // Délka 0 = celá hrana čela: na čele ji dosadí pravidlo (cabinet/handles.ts), samotná šablona 500 mm.
  build: (p: ItemParams) => oneBox(num(p, 'length') || 500, LIP, LIP / 2, 'body'),
};
