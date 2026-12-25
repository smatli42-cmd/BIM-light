// Obrázky funkcí: sokl, nožky a nohy skříně – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pg, R, L, D, type PicSet } from './base.ts';
import { oblique, type Oblique } from './oblique.ts';
import { turnedLeg } from './furniture.ts';

export const BASES: PicSet = {};
const def = into(BASES);
const spodek = (f: (q: Oblique) => string) => () => {
  const q = oblique(10, 54, 0.62);
  return L(1, 54, 75, 54, 'flr') + f(q);
};
const korp = (q: Oblique, z: number, y = 0) => q.box(0, y, z, 78, 34, 74 - z, 'g');
def(
  'sokl0',
  spodek((q) => korp(q, 0) + L(10, 54, 58, 54, 'nl3')),
);
def(
  'soklZ',
  spodek((q) => q.box(0, 7, 0, 78, 27, 16, 'n') + korp(q, 16)),
);
def(
  'soklP',
  spodek((q) => q.box(0, -1, 0, 78, 35, 16, 'n') + korp(q, 16)),
);
def(
  'soklN',
  spodek(
    (q) =>
      [6, 64].map((x) => q.box(x, 24, 0, 6, 6, 16, 'n')).join('') +
      korp(q, 16) +
      pg(
        [
          [18, 44.2],
          [54, 44.2],
          [54, 52],
          [18, 52],
        ],
        'ns',
      ) +
      [12, 53].map((x) => R(x, 44, 3.6, 10, 'nf')).join(''),
  ),
);
def(
  'soklProf',
  spodek((q) => q.box(-3, -3, 0, 84, 38, 9, 'n') + q.box(-1.5, -1.5, 9, 81, 36, 5, 'n') + korp(q, 14)),
);
def('podAi', () => {
  const q = oblique(10, 36, 0.4);
  return (
    q.box(0, 0, 0, 120, 60, 70, 'g') +
    D('M14 36L10 56M52 36L56 56M10 56H56', 'tubn') +
    D('M70 28L67 46', 'tubn') +
    D('M66 3c1 5 2 6 7 7c-5 1 -6 2 -7 7c-1 -5 -2 -6 -7 -7c5 -1 6 -2 7 -7Z', 'nf') +
    L(1, 57, 75, 57, 'flr')
  );
});
def('nohySoustr', () => {
  const q = oblique(10, 32, 0.4);
  return (
    q.box(0, 0, 0, 120, 60, 60, 'g') +
    [16, 52].map((x) => turnedLeg(x, 32, 0.9)).join('') +
    L(1, 56, 75, 56, 'flr')
  );
});
