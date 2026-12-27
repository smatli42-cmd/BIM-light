// Obrázky funkcí: díly z AI, stůl a sestava – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pairs, R, D, E, arr, same, type PicSet } from './base.ts';
import { oblique, type Oblique } from './oblique.ts';
import { tableOf, turnedLeg } from './furniture.ts';
import { BOARDS } from './boards.ts';

export const TABLES: PicSet = {};
const def = into(TABLES);
def(
  'ai',
  () =>
    D('M20 20L38 11L56 20V42L38 51L20 42Z', 'nda') +
    D('M20 20L38 29L56 20M38 29V51', 'nda') +
    D('M60 6c1 5 2 6 7 7c-5 1 -6 2 -7 7c-1 -5 -2 -6 -7 -7c5 -1 6 -2 7 -7Z', 'nf') +
    D(
      'M14 8c.7 3 1.3 3.600 4 4c-2.700 .6 -3.300 1 -4 4c-.7 -3 -1.300 -3.400 -4 -4c2.700 -.4 3.300 -1 4 -4Z',
      'nf',
    ),
);
def('podX', () => tableOf('x'));
def('podL', () => tableOf('lich'));
def('podT', () => tableOf('tubka'));
def('nohaS', () => R(14, 3, 48, 7, 'gf') + turnedLeg(38, 10, 1.75));
def(
  'rozeta',
  () =>
    R(8, 4, 60, 54, 'gf') +
    Array.from(
      { length: 8 },
      (_, i) => `<ellipse cx="38" cy="18" rx="4.6" ry="9" class="nf" transform="rotate(${i * 45} 38 30)"/>`,
    ).join('') +
    E(38, 30, 5, 5, 'nt'),
);
def('rimsa', () => {
  const q = oblique(10, 55, 0.38);
  return (
    q.box(0, 0, 0, 104, 56, 100, 'g') +
    q.box(-3, -3, 100, 110, 60, 6, 'n') +
    q.box(-7, -7, 106, 118, 66, 6, 'n') +
    q.box(-11, -11, 112, 126, 72, 5, 'n')
  );
});
def(
  'dilAi',
  () =>
    tableOf('tubka', { ox: 4, oy: 56, k: 0.25 }) +
    D(
      'M62 3c1.200 6 2.400 7 8 8c-5.600 1 -6.800 2 -8 8c-1.200 -6 -2.400 -7 -8 -8c5.600 -1 6.800 -2 8 -8Z',
      'nf',
    ),
);

for (const b of ['frame', 'legs', 'pedestal']) def('pod_' + b, () => tableOf(b));
/** Půdorys desky s nohami šedě, přidávaná noha nebo lub modře. */
const planOf = (add: string) => () =>
  R(6, 9, 64, 42, 'gf', 1) +
  add +
  pairs([10, 13], [60, 13], [10, 41], [60, 41])
    .map(([x, y]) => R(x, y, 6, 6, 'gs'))
    .join('');
def('nohaPl', planOf(R(34, 26, 8, 8, 'nf', 1)));
def('lubPl', planOf(R(35.5, 16, 5, 28, 'nf')));
def('lubPod', planOf(R(16, 27.5, 44, 5, 'nf')));
const topka = (sh: 'rect' | 'round') => () => tableOf('legs', { bn: 'g', tn: 'n', shape: sh });
def('top_rect', topka('rect'));
def('top_round', () => tableOf('pedestal', { bn: 'g', tn: 'n', shape: 'round' }));
def(
  'top_zaob',
  () =>
    D('M13 28h50c8 0 8 -14 0 -14H22c-8 0 -17 14 -9 14Z', 'nt') +
    D('M9 25c0 6 3 6 6 6h48c5 0 6 -4 6 -9', 'nl3') +
    D('M16 31V56M58 31V56M63 28V48', 'legg'),
);
def('top_oval', () => E(38, 21, 30, 11, 'nt') + D('M18 30V56M58 30V56', 'legg'));
def(
  'top_vlastni',
  () =>
    D('M8 28C10 12 28 18 36 14s30 -4 32 6c1 8 -14 8 -20 12s-42 8 -40 -4Z', 'nt') +
    D('M18 35V56M56 31V54', 'legg') +
    pairs([8, 28], [36, 14], [68, 20], [48, 32])
      .map(([x, y]) => R(x - 1.9, y - 1.9, 3.8, 3.8, 'nod'))
      .join(''),
);
const prof = (f: string) => () => f;
def('pr_4040', prof(R(20, 12, 36, 36, 'nf', 2) + R(23.5, 15.5, 29, 29, 'hole', 1)));
def('pr_6030', prof(R(25, 6, 24, 48, 'nf', 2) + R(28.5, 9.5, 17, 41, 'hole', 1)));
def('pr_80', prof(E(38, 30, 25, 25, 'nf') + E(38, 30, 22, 22, 'hole')));

const kus = (extra: (q: Oblique) => string) => () => {
  const q = oblique(6, 53, 0.32);
  const c = (x: number) => q.box(x, 0, 12, 56, 60, 74, 'g');
  return c(0) + c(56) + c(112) + extra(q);
};
def(
  'sKryci',
  kus((q) => q.box(0, 0, 86, 168, 60, 8, 'n')),
);
def('sSokl', () => {
  const q = oblique(6, 53, 0.32);
  return (
    q.box(3, 5, 0, 162, 55, 12, 'n') + [0, 56, 112].map((x) => q.box(x, 0, 12, 56, 60, 74, 'g')).join('')
  );
});
def(
  'sBok',
  kus((q) => q.box(168, -2, 0, 7, 62, 90, 'n')),
);
def('sZada', () => {
  const q = oblique(6, 53, 0.32);
  return (
    q.box(0, 62, 0, 168, 7, 106, 'n') + [0, 56, 112].map((x) => q.box(x, 0, 12, 56, 60, 74, 'g')).join('')
  );
});
/** Skupina společných dílů v liště: krycí deska i sokl najednou. */
def('spolecne', () => {
  const q = oblique(6, 53, 0.32);
  return (
    q.box(3, 5, 0, 162, 55, 12, 'n') +
    [0, 56, 112].map((x) => q.box(x, 0, 12, 56, 60, 74, 'g')).join('') +
    q.box(0, 0, 86, 168, 60, 8, 'n')
  );
});
def('sLista', () => {
  const q = oblique(6, 40, 0.32);
  return [0, 56, 112].map((x) => q.box(x, 0, 6, 56, 36, 78, 'g')).join('') + q.box(0, 0, -4, 168, 5, 10, 'n');
});
def('sedakS', same(BOARDS, 'sedak'));
def('operakS', same(BOARDS, 'operak'));
def('pridatKus', () => {
  const q = oblique(6, 53, 0.32);
  return (
    q.box(0, 0, 8, 56, 60, 78, 'g') + q.box(56, 0, 8, 56, 60, 78, 'g') + q.box(122, 0, 8, 50, 60, 78, 'n')
  );
});
def('sloucitS', () => {
  const q = oblique(6, 53, 0.32);
  return q.box(0, 0, 8, 62, 60, 78, 'g') + q.box(96, 0, 8, 62, 60, 78, 'n') + arr(46, 40, 28, 40, 0);
});
def('sestava', () => {
  const q = oblique(6, 57, 0.27);
  return (
    [0, 56, 112].map((x) => q.box(x, 0, 6, 56, 60, 62, 'g')).join('') +
    q.box(-2, -3, 68, 172, 65, 6, 'n') +
    [0, 56, 112].map((x) => q.box(x, 30, 112, 56, 34, 62, 'g')).join('')
  );
});
