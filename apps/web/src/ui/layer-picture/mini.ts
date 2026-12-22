// Miniatura skladby do seznamu typů (maketa ostatních prvků, skl.mjs mini): svislá u stěny, ležatá u desky a
// šikmá u střechy; tmavší je jádro, čárkovaně izolace.
import { f1 } from '../field-picture/drawing.ts';
import { picture } from '../window-picture/base.ts';
import type { WallLayer } from '@bim-light/core';

/** Vrstvy v pořadí výpisu (zvenku / shora). */
export type MiniLayer = Pick<WallLayer, 'function' | 'thickness'>;

const CLS = { core: 'yc', insulation: 'yi', finish: 'yf' } as const;

export function miniature(ls: readonly MiniLayer[], dir: 'v' | 'h', slope = 0): string {
  const T = ls.reduce((s, l) => s + l.thickness, 0) || 1;
  const px = Math.min(26, Math.max(11, T * 0.055));
  let c = 17 - px / 2;
  const parts = ls.map((l) => {
    const t = Math.max(0.6, (l.thickness / T) * px);
    const at = f1(c);
    const m = f1(c + t / 2);
    c += t;
    const cls = CLS[l.function];
    const shape =
      dir === 'v'
        ? `<rect class="${cls}" x="${at}" y="3" width="${f1(t)}" height="28"/>`
        : `<rect class="${cls}" x="2" y="${at}" width="30" height="${f1(t)}"/>`;
    if (l.function !== 'insulation' || t <= 4) return shape;
    return `${shape}<path class="yil" d="${dir === 'v' ? `M${m} 3v28` : `M2 ${m}h30`}"/>`;
  });
  const body = parts.join('');
  return picture(
    34,
    34,
    slope
      ? `<g transform="rotate(${-slope} 17 17) translate(17 17) scale(.84) translate(-17 -17)">${body}</g>`
      : body,
    { cls: 'lp sm' },
  );
}
