// Pomůcky testů kót: vymyšlené kóty jako z AutoCADu (kótovací čára přesahuje značky o 1,4 mm, vynášecí čáry
// ve stejné hladině, šikmé čárky v hladině „0“). Žádná data z reálných výkresů.
import type { Vec2 } from '../geometry/vec.ts';
import { path, polySegs, seg, text, v } from './test-sheet.ts';
import type { RawPath, RawText } from './types.ts';

const KOTY = { layer: 'KOTY', color: '#ff0000' };
const TICK = { layer: '0', color: '#000000' };
const OVER = 1.4;
const H = 2.5;

/** Řetězová vodorovná kóta: značky xs na výšce y, vynášecí čáry k y + side·8; čísla values (jinak skutečná). */
export function dimRow(
  xs: readonly number[],
  y: number,
  side: 1 | -1,
  scale: number,
  values: readonly (number | null)[] = [],
): { paths: RawPath[]; texts: RawText[] } {
  const x0 = xs[0] as number;
  const x1 = xs[xs.length - 1] as number;
  const paths = [
    path([[seg(v(x0 - OVER, y), v(x1 + OVER, y))]], KOTY),
    path(
      xs.map((x) => [seg(v(x, y - side * 1.5), v(x, y + side * 8))]),
      KOTY,
    ),
    path(
      xs.map((x) => [seg(v(x - 1, y - 1), v(x + 1, y + 1))]),
      TICK,
    ),
  ];
  const texts = xs.slice(1).map((x, i) => {
    const a = xs[i] as number;
    const value = values[i] ?? Math.round((x - a) * scale);
    const str = String(value);
    const w = str.length * H * 0.6;
    return text(str, v((a + x) / 2 - w / 2, y + 0.9), H, KOTY);
  });
  return { paths, texts };
}

/** Svislá kóta: značky ys na x, text otočený o 90°. */
export function dimCol(
  ys: readonly number[],
  x: number,
  side: 1 | -1,
  scale: number,
): { paths: RawPath[]; texts: RawText[] } {
  const y0 = ys[0] as number;
  const y1 = ys[ys.length - 1] as number;
  const paths = [
    path([[seg(v(x, y0 - OVER), v(x, y1 + OVER))]], KOTY),
    path(
      ys.map((y) => [seg(v(x - side * 1.5, y), v(x + side * 8, y))]),
      KOTY,
    ),
    path(
      ys.map((y) => [seg(v(x - 1, y - 1), v(x + 1, y + 1))]),
      TICK,
    ),
  ];
  const texts = ys.slice(1).map((y, i) => {
    const a = ys[i] as number;
    const str = String(Math.round((y - a) * scale));
    const w = str.length * H * 0.6;
    return text(str, v(x - 0.9, (a + y) / 2 - w / 2), H, { ...KOTY, angle: 90 });
  });
  return { paths, texts };
}

export const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  v(x, y),
  v(x + w, y),
  v(x + w, y + h),
  v(x, y + h),
  v(x, y),
];

export const outline = (pts: Vec2[], layer = 'NABYTEK') =>
  path([polySegs(...pts)], { layer, color: '#0000ff' });

/** Spojí části listu. */
export function merge(...parts: { paths: RawPath[]; texts: RawText[] }[]) {
  return { paths: parts.flatMap((p) => p.paths), texts: parts.flatMap((p) => p.texts) };
}
