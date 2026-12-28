// Obrázek řady v podhledu: místnost (nebo úroveň) ve správném poměru stran a natočená jako ve výkresu, v ní kusy a čtyři
// kóty. Čísla v obrázku jsou tatáž jako v polích pod ním.
import type { ReadRow, RowSpec } from '@bim-light/core';

type XY = readonly [number, number];
export type RowDimKey = 'edge' | 'spacing' | 'side' | 'rowSpacing';
export interface RowDim {
  readonly key: RowDimKey;
  readonly path: string;
  readonly at: XY;
  readonly text: string;
  readonly upright: boolean;
}

const [WIDE, HIGH, PAD, OFF] = [232, 190, 34, 20] as const;
/** Šířka číslice (px obrázku) písma kóty. */
const DIGIT = 7;
const text = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Směr modelu na nejbližší osu obrázku (y obrázku jde dolů). */
const axis = (v: { x: number; y: number }): XY =>
  Math.abs(v.x) >= Math.abs(v.y) ? [Math.sign(v.x), 0] : [0, -Math.sign(v.y)];

/** Kóta mezi dvěma body čáry s vynášecími čarami od `from`. */
function dim(key: RowDimKey, [p, q]: readonly [XY, XY], [a, b]: readonly [XY, XY], value: number): RowDim {
  const upright = Math.abs(p[0] - q[0]) < Math.abs(p[1] - q[1]);
  const tick = ([x, y]: XY) => `M${x - 4} ${y + 4}L${x + 4} ${y - 4}`;
  const line = ([x, y]: XY, [z, w]: XY) => `M${x} ${y}L${z} ${w}`;
  // Krátká kóta u stěny má číslo před začátkem, ať nevleze do sousední.
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const room = text(value).length * DIGIT + 6;
  const back = long < room && (key === 'edge' || key === 'side') ? (long + room) / 2 / long : 0;
  const mid: XY = [(p[0] + q[0]) / 2 - (q[0] - p[0]) * back, (p[1] + q[1]) / 2 - (q[1] - p[1]) * back];
  return {
    key,
    path: line(a, p) + line(b, q) + line(p, q) + tick(p) + tick(q),
    at: upright ? [mid[0] - 5, mid[1]] : [mid[0], mid[1] - 5],
    ...{ text: text(value), upright },
  };
}

export function rowPic({ frame: f, spec: z }: Pick<ReadRow, 'frame' | 'spec'>) {
  const [u, v] = [axis(f.u), axis(f.v)];
  const flat = u[1] === 0;
  const [w, h] = flat ? [f.length, f.width] : [f.width, f.length];
  const k = Math.min(WIDE / w, HIGH / h);
  // Počátek řady: roh obdélníku, ze kterého jde `u` i `v` dovnitř.
  const start = (i: 0 | 1) => (u[i] + v[i] < 0 ? (i ? h : w) * k : 0);
  const x0 = (320 - w * k) / 2 + 8;
  const at = (a: number, b: number): XY => [
    x0 + start(0) + (u[0] * a + v[0] * b) * k,
    PAD + start(1) + (u[1] * a + v[1] * b) * k,
  ];
  const off = OFF / k;
  // Kóty podél řady jsou u nejbližší stěny, kóty napříč u jejího začátku; čtou se nahoře a vlevo.
  const along = (key: RowDimKey, a0: number, a1: number, value: number) =>
    dim(key, [at(a0, -off), at(a1, -off)], [at(a0, 0), at(a1, 0)], value);
  const cross = (key: RowDimKey, b0: number, b1: number, value: number) =>
    dim(key, [at(-off, b0), at(-off, b1)], [at(0, b0), at(0, b1)], value);
  const dims = [
    along('edge', 0, z.edge, z.edge),
    ...(z.count > 1 ? [along('spacing', z.edge, z.edge + z.spacing, z.spacing)] : []),
    cross('side', 0, z.side, z.side),
    ...(z.rows > 1 ? [cross('rowSpacing', z.side, z.side + z.rowSpacing, z.rowSpacing)] : []),
  ];
  return {
    viewBox: `0 0 320 ${Math.round(h * k + 2 * PAD)}`,
    room: { x: x0, y: PAD, width: w * k, height: h * k },
    points: points(z).map(([a, b]) => at(a, b)),
    axes: Array.from({ length: z.rows }, (_, j) => {
      const b = z.side + z.rowSpacing * j;
      return `M${at(0, b).join(' ')}L${at(f.length, b).join(' ')}`;
    }).join(''),
    dims,
  };
}

const points = (z: RowSpec): XY[] =>
  Array.from({ length: z.rows }, (_, j) =>
    Array.from({ length: z.count }, (_, i): XY => [z.edge + z.spacing * i, z.side + z.rowSpacing * j]),
  ).flat();
