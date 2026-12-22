// Doplňky stolu jako předměty (navrh-jednotny-predmet, etapa J3; dříve doplňky atypu A4): průchodka kabelů
// a výklopný blok zásuvek leží na horním líci desky a vyříznou výřez z dílu výřez modelu, zásuvka pod deskou
// a kabelový žlab visí pod spodním lícem (`under`). Rozměry z A4 Rozhodl Code 8. IFC: kování
// IfcDiscreteAccessory, blok zásuvek el. přístroj IfcOutlet.POWEROUTLET; do kování atypu se vypisují.
import type { ItemParams, ItemShape, SymbolShape } from '../types.ts';
import type { SeatingSpec } from '../seating/types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

/** Výška krytky průchodky = hloubka dílu výřez pod lícem (výřez je průchozí, výška jen pro polohu). */
const GROMMET_H = 20;
/** Zaoblení rohů výřezu bloku zásuvek (A4). */
const BLOCK_R = 5;
/** Osazení bez volby: horní hrana v líci desky (průchodka i blok zásuvek jinak v desce sedět nejdou). */
const FLUSH: SeatingSpec = { kinds: ['recessed'], maxAbove: () => 0 };

const size = (p: ItemParams) => [num(p, 'width'), num(p, 'depth'), num(p, 'height')] as const;

const sizeParams = (w: number, d: number, h: number, max = 2000) => [
  { key: 'width', label: 'Šířka', default: w, min: 50, max, unit: 'mm' as const },
  { key: 'depth', label: 'Hloubka', default: d, min: 50, max: 1000, unit: 'mm' as const },
  { key: 'height', label: 'Výška', default: h, min: 20, max: 400, unit: 'mm' as const },
];

/** Značka kvádru: obrys (na desce plnou čarou, pod deskou skrytou). */
function outlinePlan(w: number, d: number, role: 'outline' | 'hidden'): ItemShape['plan'] {
  const o = [rect(0, 0, w, d, role)];
  return { coarse: o, medium: o, fine: o };
}

export const GROMMET: ItemTemplate = {
  id: 'grommet',
  name: 'Průchodka kabelů',
  markPrefix: 'PR',
  ifcPredefined: 'CABLEARRANGER',
  function: 'hardware',
  params: [{ key: 'diameter', label: 'Průměr', default: 60, min: 40, max: 120, unit: 'mm' }],
  roles: [{ key: 'casing', label: 'krytka' }],
  seating: FLUSH,
  check: () => null,
  build: (p): ItemShape => {
    const d = num(p, 'diameter');
    // Krytka: šedá vložka v otvoru, víko v líci desky (Rozhodl Code J3 10).
    const insert = { ...box(0, 0, 0, d, d, GROMMET_H, 'casing'), round: true };
    const ring: SymbolShape = {
      kind: 'arc',
      center: { x: d / 2, y: d / 2 },
      r: d / 2,
      from: 0,
      to: 360,
      role: 'outline',
    };
    return {
      width: d,
      depth: d,
      height: GROMMET_H,
      boxes: [insert],
      cuts: [{ shape: 'circle', x: 0, y: 0, z: 0, dx: d, dy: d, dz: GROMMET_H, radius: d / 2 }],
      plan: { coarse: [ring], medium: [ring], fine: [ring] },
    };
  },
};

export const POWER_BLOCK: ItemTemplate = {
  id: 'powerBlock',
  name: 'Výklopný blok zásuvek 3× 230 V + 2× USB',
  markPrefix: 'BZ',
  ifcPredefined: 'POWEROUTLET',
  function: 'electrical',
  electroKey: 'socket',
  params: sizeParams(420, 130, 100, 1000),
  roles: [{ key: 'casing', label: 'těleso' }],
  seating: FLUSH,
  check: () => null,
  build: (p): ItemShape => {
    const [w, d, h] = size(p);
    return {
      width: w,
      depth: d,
      height: h,
      boxes: [box(0, 0, 0, w, d, h, 'casing')],
      cuts: [{ shape: 'rect', x: 0, y: 0, z: 0, dx: w, dy: d, dz: h, radius: BLOCK_R }],
      plan: outlinePlan(w, d, 'outline'),
    };
  },
};

/** Kus pod deskou: kvádr role `role`, ve značce skrytou čarou. */
const underBox =
  (role: string) =>
  (p: ItemParams): ItemShape => {
    const [w, d, h] = size(p);
    return {
      width: w,
      depth: d,
      height: h,
      boxes: [box(0, 0, 0, w, d, h, role)],
      plan: outlinePlan(w, d, 'hidden'),
    };
  };

export const DESK_DRAWER: ItemTemplate = {
  id: 'deskDrawer',
  name: 'Zásuvka pod deskou',
  markPrefix: 'ZD',
  ifcPredefined: 'USERDEFINED',
  function: 'hardware',
  under: true,
  params: sizeParams(500, 400, 90),
  roles: [{ key: 'body', label: 'těleso' }],
  check: () => null,
  build: underBox('body'),
};

export const CABLE_TRAY: ItemTemplate = {
  id: 'cableTray',
  name: 'Kabelový žlab',
  markPrefix: 'KZ',
  ifcPredefined: 'CABLEARRANGER',
  function: 'hardware',
  under: true,
  params: sizeParams(800, 130, 100, 3000),
  roles: [{ key: 'casing', label: 'žlab' }],
  check: () => null,
  build: underBox('casing'),
};
