// Barvy, tloušťky a typy čar DXF. ACI = index barvy AutoCADu 1–255; odstíny 10–249 jdou po 15° kruhu barev
// v pěti jasech, liché s poloviční sytostí. ACI 7 je „černá na bílém papíře“ (na tmavé ploše bílá).
import { ISO_128_WIDTHS } from '../style/pens.ts';
import type { LineType } from '../style/types.ts';

const BASE = [
  '#000000',
  '#ff0000',
  '#ffff00',
  '#00ff00',
  '#00ffff',
  '#0000ff',
  '#ff00ff',
  '#000000',
  '#808080',
  '#c0c0c0',
];
const GRAYS = ['#333333', '#505050', '#696969', '#828282', '#bebebe', '#ffffff'];
const VALUES = [255, 189, 129, 104, 79];

export const hexOf = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Barva ACI jako #rrggbb. */
export function aciColor(aci: number): string {
  const i = Math.abs(Math.round(aci));
  if (i < 10) return BASE[i] ?? '#000000';
  if (i >= 250) return GRAYS[i - 250] ?? '#000000';
  const v = VALUES[Math.floor((i % 10) / 2)] ?? 255;
  const low = i % 2 ? (v * 2) / 3 : 0;
  const h = (Math.floor(i / 10) - 1) / 4;
  const mix = (d: number) => {
    const t = Math.min(1, Math.max(0, Math.abs(((((h + d) % 6) + 6) % 6) - 3) - 1));
    return low + (v - low) * t;
  };
  return hexOf(mix(0), mix(4), mix(2));
}

/** True color (kód 420, 0xRRGGBB). */
export const trueColor = (n: number): string => hexOf((n >> 16) & 255, (n >> 8) & 255, n & 255);

/** Tloušťka DXF (setiny mm) → nejbližší pero řady ISO 128; záporná (dle hladiny, výchozí) = null. */
export function penOfWeight(w: number): number | null {
  if (w < 0) return null;
  let best = 0;
  ISO_128_WIDTHS.forEach((mm, i) => {
    if (Math.abs(mm - w / 100) < Math.abs((ISO_128_WIDTHS[best] ?? 0) - w / 100)) best = i;
  });
  return best + 1;
}

const TYPES: readonly (readonly [RegExp, LineType])[] = [
  [/PHANTOM|DIVIDE|DASHDOTDOT|DVOJ|ISO(05|09|12)/, 'dash-double-dot'],
  [/CENTER|DASHDOT|DOT-?DASH|CERCH|OSA|OSOVA|ISO(04|08|10)/, 'dash-dot'],
  [/HIDDEN|SKRYT|ZAKRYT/, 'dashed-short'],
  [/DOT|TECK|ISO07/, 'dotted'],
  [/DASH|CARK|ISO(02|03)/, 'dashed'],
];

/** Název bez diakritiky velkými písmeny. */
export const plain = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

/** Typ čáry podle názvu (AutoCAD, české názvy); neznámý = plná. */
export function lineTypeOf(name: string): LineType {
  const n = plain(name);
  return TYPES.find(([re]) => re.test(n))?.[1] ?? 'solid';
}
