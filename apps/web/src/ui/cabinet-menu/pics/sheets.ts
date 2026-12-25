// Obrázky funkcí: lišty, šikmina, kóty, výkres a výpis – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pg, R, L, D, T, arr, type Draw, type PicSet } from './base.ts';
import { cab } from './cabinet.ts';
import { oblique } from './oblique.ts';

export const SHEETS: PicSet = {};
const def = into(SHEETS);
const mezi = (l: number, r: number, t: number) => () => {
  const [a, b, c] = [l ? 14 : 9, r ? 62 : 67, t ? 12 : 7];
  return (
    R(0, 0, 9, 60, 'wall') +
    R(67, 0, 9, 60, 'wall') +
    R(0, 0, 76, 7, 'wall') +
    D('M9 60V7H67V60', 'gl') +
    R(a, c, b - a, 55 - c, 'gf') +
    L((a + b) / 2, c, (a + b) / 2, 52, 'th') +
    L(0, 55, 76, 55, 'flr') +
    (l ? R(9, 7, 5, 48, 'nf') : '') +
    (r ? R(62, 7, 5, 48, 'nf') : '') +
    (t ? R(a, 7, b - a, 5, 'nf') : '')
  );
};
def('listaL', mezi(1, 0, 0));
def('listaP', mezi(0, 1, 0));
def('listaN', mezi(0, 0, 1));
def('listyV', mezi(1, 1, 1));
/** Skříň pod šikminou; f = co se přidá. */
export const underRoof =
  (f: string): Draw =>
  () =>
    pg(
      [
        [0, 0],
        [76, 0],
        [76, 12],
        [0, 46],
      ],
      'wall',
    ) +
    D('M0 46L76 12', 'gl') +
    pg(
      [
        [24, 40.5],
        [70, 20],
        [70, 55],
        [24, 55],
      ],
      'gf',
    ) +
    D('M47 30V55', 'th') +
    L(0, 55, 76, 55, 'flr') +
    f;
def('sikmina', underRoof(D('M24 40.5L70 20', 'nl3')));
def(
  'sikRuc',
  underRoof(D('M24 40.5L70 20', 'nl3') + D('M24 40.5H52', 'dm') + D('M44 40.5a20 20 0 0 0 -2 -7.4', 'dm')),
);
def(
  'zaklop',
  underRoof(
    pg(
      [
        [23, 37.4],
        [70, 16.4],
        [70, 20.4],
        [23, 41.4],
      ],
      'nf',
    ),
  ),
);
def(
  'odsaz',
  underRoof(
    pg(
      [
        [24, 40.5],
        [70, 20],
        [70, 14.8],
        [24, 35.4],
      ],
      'nda',
    ),
  ),
);

def(
  'kota',
  () =>
    R(12, 6, 52, 34, 'gf') +
    D('M12 42v10M38 42v10M64 42v10M9 48h58M9 51l6 -6M35 51l6 -6M61 51l6 -6', 'dm') +
    T(25, 46, '639', 'txs') +
    T(51, 46, '450', 'txs'),
);
def(
  'kotaRet',
  () =>
    R(12, 4, 52, 28, 'gf') +
    D('M25 4v28M38 4v28M51 4v28', 'th') +
    D('M12 34v6M25 34v6M38 34v6M51 34v6M64 34v6M9 38h58M12 44v8M64 44v8M9 50h58', 'dm') +
    T(18.5, 36.5, '¼', 'txs') +
    T(31.5, 36.5, '¼', 'txs') +
    T(44.5, 36.5, '¼', 'txs') +
    T(57.5, 36.5, '¼', 'txs'),
);
def(
  'rozpeti',
  cab((c) => D(`M${c.a} 32Q38 41 ${c.c} 32V34.6Q38 43.6 ${c.a} 34.6Z`, 'nf') + arr(14, 24, 62, 24)),
);
def(
  'kotaObn',
  () =>
    R(18, 6, 44, 34, 'gf') +
    D('M18 42v10M62 42v10M15 48h50M15 51l6 -6M59 51l6 -6M10 6v34M7 9l6 -6M7 43l6 -6', 'dm') +
    D('M46 16a9 9 0 1 0 3 7M50 12v6h-6', 'ar'),
);
def(
  'kotaZam',
  () =>
    R(8, 8, 26, 40, 'gf') +
    R(42, 8, 26, 40, 'gf') +
    D('M34 52h8', 'dm') +
    R(31, 26, 14, 11, 'nf', 2) +
    D('M34 26v-4c0 -5 8 -5 8 0v4', 'nl2'),
);
def(
  'vykres',
  () =>
    R(8, 3, 60, 54, 'paper') +
    R(14, 9, 20, 26, 'gf') +
    R(40, 9, 12, 26, 'gf') +
    R(14, 41, 20, 9, 'gf') +
    D('M14 38h20', 'dm') +
    R(42, 44, 24, 11, 'nf') +
    D('M44 48h18M44 51h12', 'hl'),
);
def(
  'vypis',
  () =>
    R(8, 5, 60, 50, 'paper') +
    R(8, 5, 60, 8, 'nf') +
    [20, 28, 36, 44].map((y) => D(`M12 ${y}h20M38 ${y}h10M54 ${y}h9`, 'th')).join('') +
    D('M8 24H68M8 32H68M8 40H68M8 48H68', 'thl'),
);
def('ve3d', () => {
  const q = oblique(16, 53, 0.38);
  return q.box(0, 0, 0, 96, 60, 118, 'n') + L(...q.p(48, 0, 4), ...q.p(48, 0, 114), 'hl');
});
def(
  'ulozit',
  () =>
    R(8, 6, 60, 48, 'gf', 2) +
    R(13, 12, 14, 18, 'gt') +
    R(31, 12, 14, 18, 'gt') +
    R(49, 12, 14, 18, 'nf') +
    R(13, 34, 14, 15, 'gt') +
    R(31, 34, 14, 15, 'gt') +
    D('M56 37v10M51 42h10', 'nl2'),
);
def(
  'obnovit',
  cab(
    (c) =>
      R(11.6, 20, 52.8, 3.4, 'nda') +
      R(11.6, 37, 52.8, 3.4, 'nda') +
      D('M46 25a9 9 0 1 0 1 9M48 20v7h-7', 'ar'),
  ),
);
def(
  'zamek',
  cab((c) => c.shelf(33, 'n') + R(31, 14, 14, 11, 'nf', 2) + D('M34 14v-3c0 -5 8 -5 8 0v3', 'nl2')),
);
def(
  'smazat',
  cab((c) => R(11.6, 32, 52.8, 3.4, 'nda') + D('M31 14l14 12M45 14l-14 12', 'nl2')),
);
