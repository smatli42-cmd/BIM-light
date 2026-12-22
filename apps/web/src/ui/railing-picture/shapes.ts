// Společné díly kreseb zábradlí pro Editor typů: obdélník, průřez madla a promítnutí dílů z jádra (railingParts).
import { type RailBar, type RailProfile } from '@bim-light/core';
import { f1, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';

/** Obdélník mezi dvěma rohy. */
export const quad = (cls: string, a: P2, b: P2): string =>
  `<rect class="${cls}" x="${f1(Math.min(a[0], b[0]))}" y="${f1(Math.min(a[1], b[1]))}" ` +
  `width="${f1(Math.abs(b[0] - a[0]))}" height="${f1(Math.abs(b[1] - a[1]))}"/>`;

export const group = (keys: string, body: string): string => (body ? `<g data-d="${keys}">${body}</g>` : '');

/** Kóta přes výplň: číslo má podklad papíru, aby šlo přečíst. */
export const halo = (dim: string): string => dim.replace('<text ', '<text class="bg" ');

export const upright = (b: RailBar): boolean => Math.abs(b.a.x - b.b.x) < 1;

/** Průřez madla se středem `c`, půlkami `hw` × `hh` (px); duté profily s dutinou, dřevo s léty. */
export function railShape(kind: RailProfile, c: P2, hw: number, hh: number, cls = 'm2'): string {
  const [x, y] = c;
  const ellipse = (k: number, extra = '') =>
    `<ellipse class="${cls}${extra}" cx="${f1(x)}" cy="${f1(y)}" rx="${f1(hw * k)}" ry="${f1(hh * k)}"/>`;
  const rect = (k: number, extra = '') =>
    quad(cls + extra, [x - hw * k, y - hh * k], [x + hw * k, y + hh * k]);
  const rings = (w: number, h: number) =>
    `<path class="hs" d="M${f1(x - w)} ${f1(y + h * 0.3)}q${f1(w)} ${f1(-h)} ${f1(2 * w)} 0` +
    `M${f1(x - w * 0.7)} ${f1(y + h * 0.75)}q${f1(w * 0.7)} ${f1(-h * 0.6)} ${f1(1.4 * w)} 0"/>`;
  switch (kind) {
    case 'round':
      return ellipse(1) + ellipse(0.82, ' hole');
    case 'oval':
      return ellipse(1);
    case 'rect':
      return rect(1) + rect(0.8, ' hole');
    case 'flat':
      return rect(1);
    case 'wood-round':
      return ellipse(1) + rings(hw * 0.6, hh * 0.7);
    case 'wood-rect':
      return rect(1) + rings(hw * 0.75, hh * 0.9);
  }
}

/** Lesk skla: dvě šikmé čáry u levého horního rohu tabule. */
export function glare(a: P2, w: number, h: number): string {
  const at = (q: number, z: number): P2 => [a[0] + w * q, a[1] + h * z];
  const l = Math.min(w, h) * 0.2;
  const one = (p: P2, k: number) => path([p, [p[0] + l * k, p[1] - l * 1.25 * k]]);
  return `<path class="hs" d="${one(at(0.28, 0.45), 1)}${one(at(0.33, 0.45), 1.6)}"/>`;
}
