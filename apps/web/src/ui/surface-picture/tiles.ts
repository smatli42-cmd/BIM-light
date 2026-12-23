// Miniatury povrchů do seznamu a obrázkové volby sekcí (maketa povrch.mjs: lookTh, plain, kindT, bondT, alT):
// miniatura ve skutečných barvách, dlaždice voleb modře jako u ostatních druhů.
import { patternPitch, type CoveringKind, type TileAlign, type TileBond } from '@bim-light/core';
import { f1 } from '../field-picture/drawing.ts';
import { clipped, picture, rect, uid } from '../window-picture/base.ts';
import { patch, shownSize, skin, type SurfaceLook } from './look.ts';

/** Kolik mm ukáže 28 px miniatury: asi dva dílce, u prken jen část délky; čar aspoň pět. */
function windowMm(l: SurfaceLook): number {
  const t = shownSize(l);
  if (t) {
    const [a, b] = [Math.min(t.w, t.h), Math.max(t.w, t.h)];
    return Math.max(28 / 0.09, 2.1 * Math.sqrt(a * Math.min(b, 4 * a)));
  }
  const pitch = l.hatch ? patternPitch(l.hatch) : Infinity;
  return Number.isFinite(pitch) ? pitch * 5 : 100;
}

export function lookThumb(l: SurfaceLook, size = 34): string {
  const [a, b] = [3, size - 3];
  const mm = windowMm(l) * ((b - a) / 28);
  const s = (b - a) / mm;
  const body = clipped(
    uid(),
    [a, a],
    [b, b],
    skin(l, patch(mm, mm), (u, v) => [a + u * s, b - v * s]),
  );
  return picture(size, size, body + rect('en0', [a, a], [b, b]), { cls: 'lp sm sf' });
}

const tile = (body: string) => picture(62, 40, body, { cls: 'lp sm' });
const p = (cls: string, d: string) => `<path class="${cls}" d="${d}"/>`;
/** Plná tenká čára (spáry na schématu). */
const thin = (d: string) => `<path class="yil" style="stroke-dasharray:none" d="${d}"/>`;
const wall = (inner: string) => tile(p('en0', 'M4 34H58M14 34V4M14 4H58') + inner);
const FACE = 'M14 4H58V34H14z';
const FLOOR = 'M4 34L18 12H58L44 34z';

export const KIND_TILES: Readonly<Record<CoveringKind, string>> = {
  paint: wall(p('yi', FACE)),
  plaster: wall(p('yi', FACE) + p('yil', 'M18 10h6M30 14h6M44 9h6M22 22h6M38 25h6M50 19h5')),
  skim: wall(p('yf', FACE) + thin('M20 26q8 -12 16 -4t16 -8')),
  tiling: wall(p('yi', 'M14 14H58V34H14z') + thin('M25 14V34M36 14V34M47 14V34M14 24H58')),
  'floor-tiles': tile(p('yi', FLOOR) + thin('M17 34L31 12M31 34L45 12M11 23H51')),
  flooring: tile(p('yi', FLOOR) + thin('M8 27H48M13 20H53M24 34L28 27M34 27L38 20M26 20L31 12')),
  ceiling: tile(
    p('yi', 'M4 8H58L46 24H16z') + p('en0', 'M16 24V38M46 24V38') + thin('M22 8L26 24M40 8L36 24M10 16H52'),
  ),
  skirting: wall(p('yc', 'M14 28H58V34H14z')),
};

const block = (x0: number, x1: number, y: number, h: number) =>
  `<rect class="yi" x="${f1(x0)}" y="${f1(y)}" width="${f1(x1 - x0)}" height="${f1(h)}"/>`;

function bondTile(shift: number): string {
  const rows = [0, 1, 2, 3].map((j) =>
    [0, 1, 2, 3]
      .map((i) => [
        Math.max(2, i * 20 - ((j * shift) % 1) * 20 + 2),
        Math.min(60, i * 20 - ((j * shift) % 1) * 20 + 21),
      ])
      .map(([a = 0, b = 0]) => (b - a > 1 ? block(a, b, 3 + j * 8.8, 8) : ''))
      .join(''),
  );
  return tile(rows.join(''));
}
export const BOND_TILES: Readonly<Record<TileBond, string>> = {
  stack: bondTile(0),
  half: bondTile(1 / 2),
  third: bondTile(1 / 3),
};

const ALIGN: Readonly<Record<TileAlign, readonly [readonly (readonly [number, number])[], string]>> = {
  corner: [
    [
      [4, 21],
      [22, 39],
      [40, 57],
    ],
    'M4 2V38M4 37H58',
  ],
  center: [
    [
      [4, 21],
      [22.5, 39.5],
      [41, 58],
    ],
    'M31 1V39',
  ],
  axis: [
    [
      [4, 12],
      [13, 30],
      [32, 49],
      [50, 58],
    ],
    'M31 1V39',
  ],
};
export const alignTile = (k: TileAlign): string => {
  const [cols, mark] = ALIGN[k];
  const rows = [5, 21].map((y) => cols.map(([a, b]) => block(a, b, y, 15)).join('')).join('');
  return tile(`${rows}<path style="stroke:var(--accent);stroke-width:2.4;fill:none" d="${mark}"/>`);
};
