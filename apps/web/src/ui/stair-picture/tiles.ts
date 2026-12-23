// Dlaždice voleb schodiště a miniatura seznamu (docs/maketa-editor-typu-ostatni.md 2.6): nosná konstrukce, spodek
// tělesa, uložení, čára řezu a horní hrana schodnice.
import {
  hasSpindle,
  type StairBodyBottom,
  type StairEndShape,
  type StairStructure,
  type StairType,
} from '@bim-light/core';
import { picture } from '../window-picture/base.ts';

export type StairCutLine = StairType['plan']['cutLine'];

const tile = (body: string): string => picture(62, 44, body, { cls: 'lp mp sm' });
const mini = (body: string): string => picture(34, 34, body, { cls: 'lp mp sm' });
const hot = (d: string) => `<path class="tl2" d="${d}"/>`;
const STEPS = 'M4 36V29H18V21H32V13H46V6H58';

export const STRUCTURE_TILES: Readonly<Record<StairStructure, string>> = {
  slab: tile(`<path class="yc" d="${STEPS}V13L22 40H4Z"/>`),
  carriage: tile(
    '<path class="yi" d="M4 26h16v3H4zM17 18h16v3H17zM30 11h16v3H30zM43 4h16v3H43z"/><path class="yc" d="M8 41L55 12v7L20 41Z"/>',
  ),
  stringers: tile(
    '<path class="yc" d="M4 41V26L46 2h13v9L22 41Z"/><path class="yil" d="M9 33H20V25H33V17H45V10H56"/>',
  ),
  cantilever: tile('<path class="yc" d="M4 27h17v5H4zM17 19h17v5H17zM30 11h17v5H30zM43 4h16v5H43z"/>'),
};

export const BOTTOM_TILES: Readonly<Record<StairBodyBottom, string>> = {
  parallel: tile(`<path class="yc" d="${STEPS}V16L22 42H4Z"/>${hot('M22 42L58 16')}`),
  stepped: tile(
    `<path class="yc" d="${STEPS}V14H54V21H40V29H26V37H12V42H4Z"/>${hot('M12 42V37H26V29H40V21H54V14')}`,
  ),
  horizontal: tile(`<path class="yc" d="${STEPS}V42H4Z"/>${hot('M4 42H58')}`),
};

export const END_TILES: Readonly<Record<StairEndShape, string>> = {
  horizontal: tile(
    `<rect class="env" x="3" y="30" width="56" height="11"/><path class="yc" d="M14 30V20H30V10H50L34 30Z"/>${hot('M14 30H34')}`,
  ),
  vertical: tile(
    `<path class="env" d="M3 30h11v11H3z"/><path class="yc" d="M14 38V20H30V10H50L22 38Z"/>${hot('M14 20V38')}`,
  ),
  notch: tile(
    `<path class="env" d="M3 24h11v8h12v9H3z"/><path class="yc" d="M14 32V20H30V10H50L30 36H26V32Z"/>${hot('M14 24V32H26V38')}`,
  ),
};

const CUTS: Readonly<Record<StairCutLine, string>> = {
  default: hot('M26 41L31 26l5 1.500l-7 -9l5 1.500L39 4'),
  double: hot('M24 41L35 4M30 41L41 4'),
  single: hot('M27 41L38 4'),
  none: '',
};
export const cutTile = (k: StairCutLine): string =>
  tile(`<path class="tp" d="M4 9H58M4 35H58M12 9V35M22 9V35M44 9V35M54 9V35"/>${CUTS[k]}`);

export const EDGE_TILES = {
  straight: tile(
    `<path class="yi" d="M4 26h16v3H4zM17 18h16v3H17zM30 11h16v3H30zM43 4h16v3H43z"/><path class="yc" d="M8 41L55 12v7L20 41Z"/>${hot('M8 41L55 12')}`,
  ),
  sawtooth: tile(
    `<path class="yc" d="M6 41V29H20V21H33V14H46V7H58V12L20 41Z"/>${hot('M6 41V29H20V21H33V14H46V7H58')}`,
  ),
} as const;

export const SPIRAL_TILE = tile(
  '<circle class="yi" cx="31" cy="22" r="19"/><path class="ys" d="M31 22V3M31 22L44.400 8.600M31 22H50M31 22L44.400 35.400M31 22V41M31 22L17.600 35.400M31 22H12M31 22L17.600 8.600"/><circle class="yc" cx="31" cy="22" r="4"/>',
);

const THUMBS: Readonly<Record<StairStructure, string>> = {
  slab: mini('<path class="yc" d="M4 30V24H11V18H18V12H25V6H31V12L10 30Z"/>'),
  carriage: mini(
    '<path class="yi" d="M3 25h9v2H3zM10 19h9v2h-9zM17 13h9v2h-9zM24 7h8v2h-8z"/><path class="yc" d="M5 31L30 10v5L11 31Z"/>',
  ),
  stringers: mini(
    '<path class="yc" d="M3 31V22L25 3h7v7L11 31Z"/><path class="ys" d="M7 25h7v-6h7v-6h7V7"/>',
  ),
  cantilever: mini(
    '<path class="yc" d="M3 25h10v3.500H3zM10 19h10v3.500H10zM17 13h10v3.500H17zM24 7h8v3.500h-8z"/>',
  ),
};
const SPIRAL = mini(
  '<circle class="yi" cx="17" cy="17" r="14"/><path class="ys" d="M17 17V3M17 17L27 7M17 17H31M17 17L27 27M17 17V31M17 17L7 27M17 17H3M17 17L7 7"/><circle class="yc" cx="17" cy="17" r="3.500"/>',
);
export const stairThumb = (t: StairType): string => (hasSpindle(t) ? SPIRAL : THUMBS[t.structure]);
