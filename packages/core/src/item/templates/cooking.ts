// Šablony Varná deska a Digestoř (navrh-editor-skrine 7.2 bod 6, STAV-nabytek-spotrebice S1, S3). Varná deska
// = černá skleněná deska na těle pod pracovní deskou, kruhy podle počtu zón; typ nese výřez 560 × 490 (údaj
// typu, menší než sklo – sklo leží na desce). Digestoř = vana a komín nebo vestavná skříňka; v půdorysu
// čárkovaně (je nad rovinou řezu). Nová digestoř stojí spodkem 1 500 mm nad podlahou.
import type { CutoutSpec } from '../../cutout/types.ts';
import type { ItemParams, ItemShape, SymbolShape } from '../types.ts';
import { box, num, rect, type ItemTemplate } from './spec.ts';

/** Tloušťka skla a hloubka těla pod sklem (mm). */
const GLASS = 6;
const BODY = 50;
const BODY_INSET = 30;

/** Středy a poloměr zón varné desky po počtu zón (soustava desky, y od zad). */
export function hobZones(w: number, d: number, n: number): { x: number; y: number; r: number }[] {
  const r = Math.min(w, d) / 6;
  const col = (k: number, cols: number) => (w / cols) * (k + 0.5);
  const row = (k: number) => (d / 2) * (k + 0.5);
  const at = (x: number, y: number, rr = r) => ({ x, y, r: rr });
  if (n <= 1) return [at(w / 2, d / 2, r * 1.3)];
  if (n === 2) return [at(w / 2, row(0)), at(w / 2, row(1))];
  if (n === 3) return [at(col(0, 2), row(0)), at(col(0, 2), row(1)), at(col(1, 2), d / 2, r * 1.3)];
  const grid = n >= 6 ? 3 : 2;
  const cells = Array.from({ length: grid * 2 }, (_, i) =>
    at(col(i % grid, grid), row(Math.floor(i / grid))),
  );
  return n === 5 ? [...cells, at(w / 2, d / 2, r * 0.8)] : cells;
}

function hobPlan(p: ItemParams): ItemShape['plan'] {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = rect(0, 0, w, d, 'outline');
  const zones = hobZones(w, d, num(p, 'zones')).map((z): SymbolShape => ({
    kind: 'arc',
    center: { x: z.x, y: z.y },
    r: z.r,
    from: 0,
    to: 360,
    role: 'inner',
  }));
  return { coarse: [outline, ...zones], medium: [outline, ...zones], fine: [outline, ...zones] };
}

/** Výřez varné desky: o 15 mm na stranu menší než sklo, střed v půli hloubky. */
export function hobCutout(p: ItemParams): CutoutSpec {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  return { shape: 'rect', width: w - 30, depth: d - 30, radius: 0, offset: d / 2, below: BODY };
}

export const HOB: ItemTemplate = {
  id: 'hob',
  name: 'Varná deska',
  markPrefix: 'VD',
  ifcPredefined: 'ELECTRICCOOKER',
  kind: 'appliance',
  params: [
    { key: 'width', label: 'Šířka', default: 590, min: 280, max: 1000, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 520, min: 400, max: 600, unit: 'mm' },
    { key: 'zones', label: 'Počet zón', default: 4, min: 1, max: 6, unit: 'ks' },
  ],
  roles: [
    { key: 'glass', label: 'sklo' },
    { key: 'casing', label: 'tělo' },
  ],
  appliance: { label: '', front: 'own', maker: '', code: '', connections: ['400V'] },
  check: () => null,
  cutout: hobCutout,
  build: (p): ItemShape => {
    const [w, d] = [num(p, 'width'), num(p, 'depth')];
    const inset = BODY_INSET;
    return {
      width: w,
      depth: d,
      height: BODY + GLASS,
      boxes: [
        box(inset, inset, 0, w - 2 * inset, d - 2 * inset, BODY, 'casing'),
        box(0, 0, BODY, w, d, GLASS, 'glass'),
      ],
      plan: hobPlan(p),
    };
  },
};

/** Komín digestoře: šířka a hloubka (mm). */
const CHIMNEY = 250;
const CANOPY = 80;

function hoodPlan(p: ItemParams): ItemShape['plan'] {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = rect(0, 0, w, d, 'hidden');
  const chimney = rect((w - CHIMNEY) / 2, 0, CHIMNEY, CHIMNEY, 'hidden');
  const lines = p['style'] === 'chimney' ? [outline, chimney] : [outline];
  return { coarse: [outline], medium: lines, fine: lines };
}

export const HOOD: ItemTemplate = {
  id: 'hood',
  name: 'Digestoř',
  markPrefix: 'DG',
  ifcPredefined: 'USERDEFINED',
  kind: 'appliance',
  elevation: 1500,
  params: [
    { key: 'width', label: 'Šířka', default: 600, min: 400, max: 1200, unit: 'mm' },
    { key: 'depth', label: 'Hloubka', default: 500, min: 250, max: 700, unit: 'mm' },
    { key: 'height', label: 'Výška', default: 700, min: 100, max: 1500, unit: 'mm' },
    { key: 'style', label: 'Provedení', default: 'chimney', options: ['chimney', 'built-in'] },
  ],
  roles: [{ key: 'casing', label: 'tělo' }],
  appliance: { label: '', front: 'own', maker: '', code: '', connections: ['230V'] },
  check: (p) =>
    p['style'] === 'chimney' && num(p, 'height') < CANOPY + 50
      ? `Digestoř: komínová potřebuje výšku aspoň ${CANOPY + 50} mm`
      : null,
  build: (p): ItemShape => {
    const [w, d, h] = [num(p, 'width'), num(p, 'depth'), num(p, 'height')];
    const boxes =
      p['style'] === 'chimney'
        ? [
            box(0, 0, 0, w, d, CANOPY, 'casing'),
            box((w - CHIMNEY) / 2, 0, CANOPY, CHIMNEY, CHIMNEY, h - CANOPY, 'casing'),
          ]
        : [box(0, 0, 0, w, d, h, 'casing')];
    return { width: w, depth: d, height: h, boxes, plan: hoodPlan(p) };
  },
};
