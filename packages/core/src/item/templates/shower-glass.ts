// Sklo sprchy (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z2): zástěna koutu, pevná i s dveřmi, a samostatná
// zástěna kolmo ke stěně. Sklo 8 mm, výška 2 000, dveře se otvírají ven.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { PartDef } from '../../item-template/custom-types.ts';
import type { ParamDef } from '../../item-template/measures.ts';
import type { ItemParams, SymbolShape } from '../types.ts';
import { METAL, mmOf } from './sanitary-parts.ts';
import { num, rect, seg, type ItemTemplate } from './spec.ts';

export const GLASS = { key: 'glass', label: 'sklo zástěny', material: 'glass' } as const;
/** Tloušťka skla a mezera pod ním nad podlahou (mm). */
export const [PANE, GAP] = [8, 6];
/** Hloubka profilu, kterým sklo drží na stěně (mm). */
const PROFILE = 20;
/** Pevný díl vedle dveří užší než tohle se nestaví (mm). */
const MIN_FIXED = 40;

export const choice = (key: string, label: string, options: readonly [string, ...string[]]): ParamDef => ({
  ...{ key, label, unit: 'mm', default: options[0], options },
});
const DOOR = 'pane = "S dveřmi"';
export const SCREEN_H = mmOf('height', 'Výška zástěny', 2000, 1800, 2400);
export const DOOR_W = mmOf('door', 'Šířka dveří', 600, 400, 1000);
export const text = (p: ItemParams, k: string) => String(p[k]);
const hasDoor = (p: ItemParams) => text(p, 'pane') === 'S dveřmi';

type Box = Required<Pick<PartDef, 'x' | 'y' | 'z' | 'dx' | 'dy' | 'dz'>>;
export const block = (id: string, name: string, role: string, b: Box, when?: string): PartDef => ({
  ...{ id, name, role, shape: { kind: 'box' }, ...b, ...(when && { when }) },
});

/** Skla koutu: boční na celou délku, s dveřmi i přední díl a křídlo. `z` = spodek skla. */
export function screenParts(z: number): PartDef[] {
  const up = { z, dz: `height - ${z}` };
  const front = { y: `depth - ${PANE}`, dy: PANE, ...up };
  const side = `width - ${PANE}`;
  return [
    block('sklo', 'Sklo zástěny', 'glass', { x: side, y: 0, dx: PANE, dy: 'depth', ...up }, 'pane <> "Bez"'),
    block(
      'profil',
      'Profil u stěny',
      'metal',
      { x: `${side} - 4`, y: 0, dx: 12, dy: PROFILE, ...up },
      'pane <> "Bez"',
    ),
    block(
      ...(['vzpera', 'Vzpěra zástěny', 'metal'] as const),
      { x: 0, y: 'depth - 60', dx: side, dy: 14, z: 'height - 24', dz: 14 },
      'pane = "Pevná"',
    ),
    block(
      ...(['predni', 'Přední pevný díl', 'glass'] as const),
      { x: 0, dx: `max(${side} - door, 1)`, ...front },
      `${DOOR} and ${side} - door >= ${MIN_FIXED}`,
    ),
    block(
      'dvere',
      'Dveře zástěny',
      'glass',
      { x: `${side} - min(door, ${side})`, dx: `min(door, ${side})`, ...front },
      DOOR,
    ),
    block(
      ...(['madlo', 'Madlo dveří', 'metal'] as const),
      { x: `${side} - 70`, y: `depth - ${PANE + 34}`, dx: 16, dy: 34, z: 900, dz: 300 },
      DOOR,
    ),
  ];
}

/** Zavřené dveře a jejich otevření ven do místnosti. */
function doorPlan(hx: number, y: number, w: number): SymbolShape[] {
  return [{ kind: 'arc', center: { x: hx, y }, r: w, from: 0, to: 90, role: 'inner' }, seg(hx, y, hx, y + w)];
}

export function screenPlan(p: ItemParams): { glass: SymbolShape[]; swing: SymbolShape[] } {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  if (text(p, 'pane') === 'Bez') return { glass: [], swing: [] };
  const side = rect(w - PANE, 0, PANE, d, 'outline');
  if (!hasDoor(p)) return { glass: [side], swing: [] };
  const door = Math.min(num(p, 'door'), w - PANE);
  return {
    glass: [side, rect(0, d - PANE, w - PANE, PANE, 'outline')],
    swing: doorPlan(w - PANE - door, d, door),
  };
}

/** Samostatná zástěna: sklo kolmo ke stěně, s dveřmi pevný díl u stěny a křídlo za ním. */
export const SHOWER_SCREEN: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'showerScreen', name: 'Sprchová zástěna', markPrefix: 'ZA', ifcPredefined: 'USERDEFINED' },
    function: 'fixture',
    params: [
      mmOf('depth', 'Délka', 1200, 300, 2000),
      SCREEN_H,
      DOOR_W,
      choice('pane', 'Zástěna', ['Pevná', 'S dveřmi']),
    ],
    checks: [
      {
        formula: `pane <> "S dveřmi" or door <= depth - ${MIN_FIXED}`,
        message: `vedle dveří zástěny musí zbýt pevný díl aspoň ${MIN_FIXED} mm`,
      },
    ],
    roles: [GLASS, METAL],
    parts: [
      block('sklo', 'Sklo zástěny', 'glass', {
        ...{ x: 0, y: PROFILE, z: GAP, dx: PANE, dz: `height - ${GAP}` },
        dy: `if(${DOOR}, depth - door, depth) - ${PROFILE}`,
      }),
      block(
        ...(['dvere', 'Dveře zástěny', 'glass'] as const),
        { x: 0, y: 'depth - door', z: GAP, dx: PANE, dy: 'door', dz: `height - ${GAP}` },
        DOOR,
      ),
      block('profil', 'Profil u stěny', 'metal', {
        x: 0,
        y: 0,
        z: GAP,
        dx: PANE,
        dy: PROFILE,
        dz: `height - ${GAP}`,
      }),
    ],
  },
  {
    size: (p) => ({ width: PANE, depth: num(p, 'depth'), height: num(p, 'height') }),
    plan: (p) => {
      const [d, w] = [num(p, 'depth'), num(p, 'door')];
      const glass = [rect(0, 0, PANE, d, 'outline')];
      const swing: SymbolShape[] = hasDoor(p)
        ? [
            { kind: 'arc', center: { x: PANE, y: d - w }, r: w, from: 0, to: 90, role: 'inner' },
            seg(PANE, d - w, PANE + w, d - w),
          ]
        : [];
      return { coarse: glass, medium: [...glass, ...swing], fine: [...glass, ...swing] };
    },
  },
);
