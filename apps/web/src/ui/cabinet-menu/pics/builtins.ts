// Obrázky funkcí: vestavby a pracovní deska – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pairs, pt, pg, n1, R, L, D, E, T, type PicSet } from './base.ts';
import { cab, type Cab } from './cabinet.ts';
import { oblique } from './oblique.ts';
import { kitchen } from './furniture.ts';

export const BUILTINS: PicSet = {};
const def = into(BUILTINS);
const sloup = (f: (c: Cab) => string) =>
  cab((c) => c.shelf(12, 'g') + c.shelf(45, 'g') + f(c), { x0: 14, x1: 62 });
const spot = (x: number, y: number, w: number, h: number, k = 'nf') => R(x, y, w, h, k, 1);
def(
  'trouba',
  sloup(
    () =>
      spot(17, 15, 42, 29.5) +
      R(20, 18, 36, 4, 'nt') +
      E(24, 20, 1.2, 1.2, 'hf') +
      E(52, 20, 1.2, 1.2, 'hf') +
      R(20.5, 26.5, 35, 14.5, 'dark', 1) +
      R(22, 24, 32, 1.4, 'hf'),
  ),
);
def(
  'mikro',
  sloup(() => spot(17, 20, 42, 23) + R(19.5, 23, 28, 17, 'dark', 1) + D('M53 25h3M53 29h3M53 33h3', 'hl')),
);
def(
  'kompakt',
  sloup(() => spot(17, 19, 42, 25) + R(20, 21.4, 36, 3.6, 'nt') + R(20.5, 28.5, 35, 12.5, 'dark', 1)),
);
def(
  'mycka',
  cab(
    () =>
      spot(9.6, 3.6, 56.8, 51.8) +
      R(9.6, 3.6, 56.8, 7, 'nt') +
      E(16, 7.2, 1.2, 1.2, 'hf') +
      E(21, 7.2, 1.2, 1.2, 'hf') +
      R(24, 14, 28, 2, 'hf') +
      D('M30 32c0 -5 8 -12 8 -12s8 7 8 12a8 8 0 0 1 -16 0Z', 'nt'),
    { y0: 8 },
  ),
);
def(
  'lednice',
  cab(
    () =>
      spot(23.6, 3.6, 28.8, 34) +
      spot(23.6, 38.4, 28.8, 17) +
      R(48, 26, 1.8, 9, 'hf') +
      R(48, 41, 1.8, 7, 'hf') +
      D('M35 14v8M31.6 16l6.8 4M38.4 16l-6.8 4', 'hl'),
    { x0: 21, x1: 55 },
  ),
);
def(
  'kavovar',
  sloup(
    () =>
      spot(17, 15, 42, 29.5) +
      R(27, 23, 22, 18, 'dark', 1) +
      R(35.6, 23, 4.8, 5, 'nt') +
      R(34, 34, 8, 6, 'nt', 1),
  ),
);
def(
  'ohrev',
  sloup(
    () =>
      spot(17, 31, 42, 13) +
      R(29, 35, 18, 2, 'hf') +
      D('M30 27c-2 -3 2 -4 0 -7M38 27c-2 -3 2 -4 0 -7M46 27c-2 -3 2 -4 0 -7', 'nl'),
  ),
);
def('varna', () =>
  kitchen('g', (q) => {
    const p = pairs([50, 10], [116, 10], [116, 50], [50, 50]).map(([x, y]) => q.p(x, y, 90));
    return (
      pg(p, 'dark') +
      pairs([68, 20], [98, 20], [68, 40], [98, 40])
        .map(([x, y]) => {
          const c = q.p(x, y, 90);
          return E(c[0], c[1], 3.4, 2, 'ring');
        })
        .join('')
    );
  }),
);
def(
  'digestor',
  () =>
    kitchen('g') +
    pg(
      [
        [28, 2],
        [42, 2],
        [42, 12],
        [50, 20],
        [20, 20],
        [28, 12],
      ],
      'nf',
    ) +
    R(20, 20, 30, 3, 'ns'),
);
def('drez', () =>
  kitchen('g', (q) => {
    const p = (a: number, b: number, c: number, d: number, z: number) =>
      pairs([a, b], [c, b], [c, d], [a, d]).map(([x, y]) => q.p(x, y, z));
    return (
      pg(p(40, 10, 108, 50, 90), 'nt') +
      pg(p(46, 14, 82, 46, 90), 'dark2') +
      D(`M${pt(q.p(96, 46, 90))}v-8c0 -4 -7 -4 -7 0v2`, 'tubn')
    );
  }),
);
def('umyvadlo', () =>
  kitchen('g', (q) => {
    const c = q.p(80, 30, 96);
    return (
      D(`M${n1(c[0] - 12)} ${n1(c[1])}c1 8 23 8 24 0Z`, 'nf') +
      E(c[0], c[1], 12, 4, 'nt') +
      E(c[0], c[1], 9, 2.7, 'dark2')
    );
  }),
);
def('pracDeska', () => kitchen('n'));
def('deskaVol', () => {
  const q = oblique(6, 24, 0.36);
  return D('M14 24l-4 32M20 24l5 32M44 24l-4 32M50 24l5 32', 'legg') + q.box(0, 0, 0, 150, 70, 9, 'n');
});
def(
  'deskaRoh',
  () =>
    D('M6 8H70V34C70 46 62 52 52 52H6Z', 'gt') +
    D('M70 34C70 46 62 52 52 52', 'nl3') +
    D('M52 34L64.5 47', 'dm') +
    T(48, 32, 'R', 'tx'),
);
def('spojP', () => D('M4 6H72V54H46V32H4Z', 'gt') + L(46, 32, 72, 6, 'nl3'));
def('spojT', () => D('M4 6H72V54H46V32H4Z', 'gt') + L(46, 6, 46, 32, 'nl3'));
def('spojR', () => D('M4 14H72V44H4Z', 'gt') + L(40, 14, 40, 44, 'nl3'));
def('presah', () => R(20, 24, 50, 32, 'gf') + R(8, 14, 64, 10, 'nf') + D('M8 30v8M20 30v8M8 34h12', 'dm'));
