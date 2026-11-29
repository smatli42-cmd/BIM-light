// Obrázky prvků krovu v kontextu (K3 bod 5): z jednoduchých hranolů (iso.ts), rozměry v dm, vlastní kresba.
// Okap je vpředu (y = 0), hřeben vzadu (−y), délka krovu podél x; sklon střechy 0,75 (≈ 37°).
import type { BeamRole } from '@bim-light/core';
import type { P3, Prism } from './iso.ts';

const K = 0.75;
/** Spodní líc krokve nad bodem y (krokev vpředu, okap y = 2). */
const zr = (y: number) => -0.1 + K * (2 - y);
/** Totéž i pro zadní rovinu (hřeben y = −12, zrcadlově). */
const zm = (y: number) => zr(y < -12 ? -24 - y : y);

const wall = (x0: number, x1: number, y = 0): Prism => ({
  a: [x0, y, -6],
  b: [x1, y, -6],
  w: 3,
  h: 6,
  base: 'bottom',
  kind: 'wall',
});
const along = (kind: string, a: P3, b: P3, w: number, h: number, base: Prism['base'] = 'bottom'): Prism => ({
  a,
  b,
  w,
  h,
  base,
  kind,
});
const wallplate = (x0: number, x1: number, y = 0) => along('wallplate', [x0, y, 0], [x1, y, 0], 1.4, 1.4);
const rafter = (x: number, y1 = -12) => along('rafter', [x, 2, zr(2)], [x, y1, zr(y1)], 0.8, 1.6);
const backRafter = (x: number) => along('rafter', [x, -26, zr(2)], [x, -12, zr(-12)], 0.8, 1.6);
const purlin = (x0: number, x1: number, y = -6) =>
  along('purlin', [x0, y, zm(y) - 2], [x1, y, zm(y) - 2], 1.6, 2);
function postAndBraces(x: number, y = -6): Prism[] {
  const top = zm(y) - 2;
  return [
    along('post', [x, y, -2], [x, y, top], 1.4, 1.4, 'center'),
    along('brace', [x, y, top - 2.2], [x + 2.4, y, top], 1.2, 1.2, 'center'),
    along('brace', [x, y, top - 2.2], [x - 2.4, y, top], 1.2, 1.2, 'center'),
  ];
}
function collarPair(x: number, z: number): Prism[] {
  const y0 = 2 - (z - zr(2)) / K;
  const y1 = -26 + (2 - y0);
  return [-0.7, 0.7].map((dx) =>
    along('collar', [x + dx, y0 + 0.6, z], [x + dx, y1 - 0.6, z], 0.6, 1.6, 'center'),
  );
}

/** Nárožní krokev v rohu zdí (roh v počátku, dům k +x a −y) s námětky. */
function hipCorner(kind: 'hip' | 'valley'): Prism[] {
  const hz = (t: number) => 1.3 + K * t;
  return [
    wall(-1.5, 10),
    { ...wall(-1.5, 10), a: [0, -10, -6], b: [0, 1.5, -6] },
    along('wallplate', [-0.7, 0, 0], [10, 0, 0], 1.4, 1.4),
    along('wallplate', [0, -10, 0], [0, 0.7, 0], 1.4, 1.4),
    along(kind, [-1.5, 1.5, hz(-1.5)], [8, -8, hz(8)], 1, 2),
    ...[3, 6].flatMap((t) => [
      along('rafter', [t, 2, zr(2)], [t, -t + 0.6, hz(t)], 0.8, 1.6),
      along('rafter', [-2, -t, zr(2)], [t - 0.6, -t, hz(t)], 0.8, 1.6),
    ]),
  ];
}

export type PictureKey = BeamRole | 'eavesPurlin';

/** Obrázek prvku v kontextu (hranoly; zvýrazní se hranoly s `kind` = role). */
export function picture(key: PictureKey): Prism[] {
  switch (key) {
    case 'wallplate':
    case 'eavesPurlin':
      return [wall(-1, 9), wallplate(-1, 9), rafter(1, -5), rafter(5, -5)];
    case 'rafter':
      return [wall(-1, 9), wallplate(-1, 9), purlin(-1, 9), rafter(1), rafter(5)];
    case 'purlin':
      return [purlin(-1, 9), ...postAndBraces(4), rafter(0.5, -9), rafter(7.5, -9)];
    case 'post':
    case 'brace':
      return [purlin(-1, 9), ...postAndBraces(4)];
    case 'collar':
      return [rafter(0), backRafter(0), ...collarPair(0, 6)];
    case 'trimmer':
      return [
        rafter(0, -10),
        rafter(6, -10),
        along('trimmer', [0, -4, zr(-4)], [6, -4, zr(-4)], 0.8, 1.6),
        along('trimmer', [0, -8, zr(-8)], [6, -8, zr(-8)], 0.8, 1.6),
      ];
    case 'hip':
    case 'valley':
      return hipCorner(key);
    default:
      return [along('beam', [0, 0, 0], [8, 0, 0], 1.2, 1.6, 'center')];
  }
}

/** Celkové schéma krovu (stojatá stolice, sedlová střecha) pro panel nástroje Trám. */
export function overall(): Prism[] {
  const xs = [0, 5, 10];
  return [
    wallplate(-1, 11),
    wallplate(-1, 11, -24),
    purlin(-1, 11),
    purlin(-1, 11, -18),
    ...postAndBraces(5),
    ...postAndBraces(5, -18),
    ...xs.map((x) => rafter(x)),
    ...xs.map((x) => backRafter(x)),
    ...collarPair(5, 6.5),
    along('trimmer', [0, -3, zr(-3)], [5, -3, zr(-3)], 0.8, 1.6),
  ];
}
