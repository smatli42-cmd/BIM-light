// Texty povrchu v seznamu, souhrnech a údajích ke čtení (docs/maketa-editor-typu-ostatni.md 2.8 a 2.9).
import { patternPitch, type TileAlign, type TileBond } from '@bim-light/core';
import { dec1, mm } from '../../field-picture/drawing.ts';
import { shownSize, type SurfaceLook } from '../../surface-picture/index.ts';

export const BOND_SHORT: Readonly<Record<TileBond, string>> = {
  stack: 'na střih',
  half: 'půl',
  third: 'třetina',
};
const BOND_LONG: Readonly<Record<TileBond, string>> = {
  stack: 'na střih',
  half: 'půl vazby',
  third: 'třetina vazby',
};
export const ALIGN_NAMES: Readonly<Record<TileAlign, string>> = {
  corner: 'od rohu',
  center: 'dílec na střed',
  axis: 'spára na střed',
};

const num = (v: number) => (Number.isInteger(v) ? mm(v) : dec1(v));
export const bondOf = (l: SurfaceLook): string => BOND_LONG[l.tile?.bond ?? 'stack'];
export const jointOf = (l: SurfaceLook): string => (l.tile ? num(l.tile.joint) : '');

/** „300 × 600“; bez dílců rozteč čar, nebo nic. */
export function sizeOf(l: SurfaceLook): string {
  const t = shownSize(l);
  if (t) return `${num(t.w)} × ${num(t.h)}`;
  const p = l.hatch ? patternPitch(l.hatch) : Infinity;
  return Number.isFinite(p) ? `rozteč ${num(p)}` : '';
}

/** „spára 2“, u kazet „profil 24“. */
export const jointText = (l: SurfaceLook): string =>
  l.tile ? `${l.grid ? 'profil' : 'spára'} ${jointOf(l)}` : '';

/** Podtitulek povrchu v seznamu: „250 × 65 · půl vazby“, „rozteč 500“, „jen barva“. */
export const lookSub = (l: SurfaceLook): string =>
  l.tile ? `${sizeOf(l)} · ${l.grid ? jointText(l) : bondOf(l)}` : sizeOf(l) || 'jen barva';
