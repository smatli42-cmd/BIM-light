// Obrázky funkcí: grafika na dílci (atyp A6) – v schválené maketě nejsou, kreslené jejím vzorem: šedý dílec, modře to,
// co funkce přidá. Piktogramy jsou tytéž kresby, které se dají na dílec.
import { SYMBOL_KEYS, SYMBOLS, type SymbolKey } from '@bim-light/core';
import { D, E, into, L, R, T, type PicSet } from './base.ts';

export const GRAPHICS: PicSet = {};
const def = into(GRAPHICS);

const board = (extra: string) => R(6, 4, 64, 52, 'gf') + extra;
/** Piktogram `size` × `size` s rohem v (x, y). */
const symbol = (k: SymbolKey, x: number, y: number, size: number) =>
  `<path class="hf" fill-rule="evenodd" transform="translate(${x} ${y}) scale(${size / 100})" d="${SYMBOLS[k].d}"/>`;

for (const k of SYMBOL_KEYS) def(`gr_${k}`, () => board(symbol(k, 20, 12, 36)));
def('gr_text', () => board(T(38, 35, 'TEXT', 'txg')));
def(
  'gr_logo',
  () =>
    board(
      R(14, 14, 48, 22, 'nt', 2) +
        E(26, 25, 6, 6, 'hf') +
        R(37, 20, 19, 3.4, 'hf') +
        R(37, 27, 13, 3.4, 'hf'),
    ) + D('M38 54V42M33 47l5 -5l5 5', 'ar'),
);
def('grafika', () =>
  board(symbol('plast', 11, 13, 24) + symbol('papir', 40, 13, 24) + R(14, 43, 48, 5, 'nf')),
);

/** Dílec v řezu, nahoře lícem. */
const cut = (extra: string) => D('M4 28H72V54H4Z', 'cut') + extra;
def('gr_print', () => cut(L(22, 26.4, 54, 26.4, 'nl3')));
def('gr_sticker', () => cut(D('M18 27H50c6 0 8 -4 9 -10', 'nl2') + L(18, 23.6, 47, 23.6, 'nl')));
def(
  'gr_engrave',
  () =>
    D('M4 28H22l4 5l4 -5h5l4 5l4 -5h5l4 5l4 -5H72V54H4Z', 'cut') +
    D('M22 28l4 5l4 -5M35 28l4 5l4 -5M48 28l4 5l4 -5', 'nl2'),
);
def(
  'gr_mill',
  () =>
    D('M4 28H26V41H50V28H72V54H4Z', 'cut') +
    D('M26 28V41H50V28', 'nl2') +
    R(33, 6, 10, 22, 'nt', 1.5) +
    D('M35 28l6 6M35 34l6 6', 'nl'),
);
def('gr_lettering', () => cut(R(17, 14, 12, 14, 'nf') + R(33, 14, 12, 14, 'nf') + R(49, 14, 12, 14, 'nf')));
