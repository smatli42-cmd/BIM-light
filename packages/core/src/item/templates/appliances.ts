// Šablony vestavných spotřebičů (navrh-editor-skrine 7.2 bod 6, STAV-nabytek-spotrebice S1): trouba,
// mikrovlnka, kompakt, myčka, lednice, kávovar a zásuvka na ohřev. Zjednodušený model bez GLB: tělo kvádr,
// u vlastního čela dvířka, ovládací pás a madlo; integrované spotřebiče (myčka, lednice) jen tělo – čelo dá
// skříň. Půdorys: hrubá = obrys, střední a jemná + líc čela; zkratku kreslí kresba z údajů typu.
import type { ApplianceSpec } from '../../appliance/types.ts';
import type { ItemBox, ItemParams, ItemShape, ItemTemplateId } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

/** Tloušťka čela a madla (mm). */
const FRONT = 20;
const HANDLE = 25;

interface Def {
  readonly id: ItemTemplateId;
  readonly name: string;
  readonly mark: string;
  readonly ifc: string;
  readonly size: readonly [number, number, number];
  /** Výška ovládacího pásu nahoře (0 = bez); null = integrované čelo (jen tělo). */
  readonly control: number | null;
  readonly spec: ApplianceSpec;
  /** Tělo dole vpředu ustoupí za sokl linky (myčka): hloubka a výška výřezu. */
  readonly toe?: readonly [number, number];
}

function boxes(p: ItemParams, { control, toe, size, spec }: Def): ItemBox[] {
  const [w, d, h] = [num(p, 'width'), num(p, 'depth'), num(p, 'height')];
  if (control === null && toe)
    return [box(0, 0, 0, w, d - toe[0], toe[1], 'casing'), box(0, 0, toe[1], w, d, h - toe[1], 'casing')];
  if (control === null) return [box(0, 0, 0, w, d, h, 'casing')];
  const yf = d - FRONT - HANDLE;
  const door = h - control;
  const n = spec.niche;
  const over = n
    ? ([Math.max(0, size[0] - n.width.min), Math.max(0, size[2] - n.height.min)] as const)
    : ([0, 0] as const);
  return [
    // Čelo přesahuje přes korpus, tělo za ním se vejde do nejmenší niky.
    box(over[0] / 2, 0, 0, w - over[0], yf, h - over[1], 'casing'),
    box(0, yf, 0, w, FRONT, door, 'front'),
    ...(control > 0 ? [box(0, yf, door, w, FRONT, control, 'control')] : []),
    box(40, d - HANDLE, Math.max(0, door - 50), w - 80, HANDLE, 20, 'handle'),
  ];
}

function plan(p: ItemParams, control: number | null): ItemShape['plan'] {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = rect(0, 0, w, d, 'outline');
  if (control === null) return { coarse: [outline], medium: [outline], fine: [outline] };
  const face = seg(0, d - FRONT - HANDLE, w, d - FRONT - HANDLE);
  const handle = seg(40, d - HANDLE / 2, w - 40, d - HANDLE / 2);
  return { coarse: [outline], medium: [outline, face], fine: [outline, face, handle] };
}

function template(d: Def): ItemTemplate {
  const [w, dp, h] = d.size;
  return {
    id: d.id,
    name: d.name,
    markPrefix: d.mark,
    ifcPredefined: d.ifc,
    function: 'appliance',
    params: [
      { key: 'width', label: 'Šířka', default: w, min: 300, max: 1200, unit: 'mm' },
      { key: 'depth', label: 'Hloubka', default: dp, min: 250, max: 800, unit: 'mm' },
      { key: 'height', label: 'Výška', default: h, min: 100, max: 2200, unit: 'mm' },
    ],
    roles: [
      { key: 'casing', label: 'tělo' },
      ...(d.control === null
        ? []
        : [
            { key: 'front', label: 'čelo' },
            { key: 'control', label: 'ovládací pás' },
            { key: 'handle', label: 'madlo' },
          ]),
    ],
    appliance: d.spec,
    check: () => null,
    build: (p): ItemShape => ({
      width: num(p, 'width'),
      depth: num(p, 'depth'),
      height: num(p, 'height'),
      boxes: boxes(p, d),
      plan: plan(p, d.control),
    }),
  };
}

const niche = (w: [number, number], h: [number, number], depth: number) => ({
  width: { min: w[0], max: w[1] },
  height: { min: h[0], max: h[1] },
  depth,
});

const spec = (s: Omit<ApplianceSpec, 'maker' | 'code'>): ApplianceSpec => ({ maker: '', code: '', ...s });

export const OVEN = template({
  id: 'oven',
  name: 'Trouba vestavná',
  mark: 'T',
  ifc: 'ELECTRICCOOKER',
  // Tělo 548 za čelem (Bosch), s čelem a madlem 593.
  size: [595, 593, 595],
  control: 90,
  spec: spec({ label: 'T', niche: niche([560, 568], [585, 595], 550), front: 'own', connections: ['230V'] }),
});

export const MICROWAVE = template({
  id: 'microwave',
  name: 'Mikrovlnná trouba vestavná',
  mark: 'MV',
  ifc: 'MICROWAVE',
  size: [595, 400, 382],
  control: 0,
  spec: spec({ label: 'MV', niche: niche([560, 568], [362, 382], 300), front: 'own', connections: ['230V'] }),
});

export const COMPACT_OVEN = template({
  id: 'compactOven',
  name: 'Kompaktní trouba',
  mark: 'KT',
  ifc: 'ELECTRICCOOKER',
  size: [595, 570, 455],
  control: 90,
  spec: spec({ label: 'KT', niche: niche([560, 568], [450, 455], 550), front: 'own', connections: ['230V'] }),
});

export const DISHWASHER = template({
  id: 'dishwasher',
  name: 'Myčka vestavná 60',
  mark: 'MY',
  ifc: 'DISHWASHER',
  size: [598, 550, 815],
  control: null,
  toe: [100, 85],
  spec: spec({
    label: 'MY',
    niche: niche([600, 604], [815, 875], 550),
    front: 'integrated',
    connections: ['230V', 'water', 'drain'],
  }),
});

export const FRIDGE = template({
  id: 'fridge',
  name: 'Lednice vestavná',
  mark: 'LED',
  ifc: 'REFRIGERATOR',
  size: [556, 545, 1770],
  control: null,
  spec: spec({
    label: 'LED',
    niche: niche([560, 570], [1772, 1788], 550),
    front: 'integrated',
    connections: ['230V'],
  }),
});

export const COFFEE_MACHINE = template({
  id: 'coffeeMachine',
  name: 'Kávovar vestavný',
  mark: 'KV',
  ifc: 'KITCHENMACHINE',
  size: [595, 470, 455],
  control: 0,
  spec: spec({ label: 'KV', niche: niche([560, 568], [450, 455], 450), front: 'own', connections: ['230V'] }),
});

export const WARMING_DRAWER = template({
  id: 'warmingDrawer',
  name: 'Zásuvka na ohřev',
  mark: 'ZO',
  ifc: 'USERDEFINED',
  size: [595, 550, 140],
  control: 0,
  spec: spec({ label: 'ZO', niche: niche([560, 568], [140, 145], 550), front: 'own', connections: ['230V'] }),
});
