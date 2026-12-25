// Obrázky funkcí: čela, posuvné dveře, pant, styl a úchytky – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pg, R, L, D, E, arr, shine, same, type PicSet } from './base.ts';
import { cab, type Cab } from './cabinet.ts';
import { frontStyle, handleOn } from './parts.ts';

export const FRONTS: PicSet = {};
const def = into(FRONTS);
const obsah = (c: Cab) => c.shelf(21, 'g') + c.shelf(38, 'g');
def(
  'cela',
  cab((c) => obsah(c) + c.door(9.5, 38, 3.5, 55.5, 'l') + c.door(38, 66.5, 3.5, 55.5, 'r')),
);
def(
  'dvL',
  cab((c) => obsah(c) + c.door(9.5, 66.5, 3.5, 55.5, 'l')),
);
def(
  'dvP',
  cab((c) => obsah(c) + c.door(9.5, 66.5, 3.5, 55.5, 'r')),
);
def('dvPar', same(FRONTS, 'cela'));
const zas = (hs: readonly number[], open: number) =>
  cab((c) => {
    let y = 3.5;
    const sum = hs.reduce((a, b) => a + b, 0);
    let s = '',
      o = '';
    hs.forEach((h, i) => {
      const dy = (52.4 * h) / sum - 1;
      if (i === open)
        o =
          pg(
            [
              [11, y],
              [65, y],
              [70, y + 6],
              [6, y + 6],
            ],
            'nt',
          ) +
          R(6, y + 6, 64, dy, 'nf') +
          R(30, y + 5 + dy / 2, 16, 2.2, 'hf', 1);
      else s += R(9.6, y, 56.8, dy, 'nf') + R(30, y + dy / 2 - 1, 16, 2.2, 'hf', 1);
      y += dy + 1;
    });
    return s + o;
  });
def('zasuvky', zas([1, 1, 1], 1));
def('zasNest', zas([1, 1, 2.2], -1));
def(
  'vyklop',
  cab(
    (c) =>
      obsah(c) +
      pg(
        [
          [9.5, 3.5],
          [66.5, 3.5],
          [71, 19],
          [5, 19],
        ],
        'nf',
      ) +
      R(30, 15.4, 16, 2, 'hf', 1) +
      arr(38, 34, 38, 23, 0),
  ),
);
def(
  'sklop',
  cab(
    (c) =>
      c.shelf(21, 'g') +
      pg(
        [
          [9.5, 41],
          [66.5, 41],
          [72, 55],
          [4, 55],
        ],
        'nf',
      ) +
      R(30, 51.4, 16, 2, 'hf', 1) +
      arr(38, 27, 38, 37, 0),
  ),
);
def(
  'posuvne',
  () =>
    R(4, 3, 68, 53, 'gf') +
    R(4, 3, 68, 3.4, 'gs') +
    R(4, 53, 68, 3, 'gs') +
    R(6, 6.6, 34, 46.2, 'gt') +
    R(34, 7.6, 35, 45.4, 'nf') +
    L(1, 56, 75, 56, 'flr') +
    arr(26, 30, 50, 30),
);
def(
  'posMezi',
  () =>
    R(4, 6, 6, 44, 'cut') +
    R(66, 6, 6, 44, 'cut') +
    R(10, 6, 56, 5, 'cut') +
    R(10.5, 36, 31, 5, 'nf') +
    R(35, 43, 30.5, 5, 'nf'),
);
def(
  'posPred',
  () =>
    R(8, 4, 6, 34, 'cut') +
    R(62, 4, 6, 34, 'cut') +
    R(14, 4, 48, 5, 'cut') +
    R(6, 41, 35, 5, 'nf') +
    R(35, 48, 35, 5, 'nf'),
);
const kridlo = (k: number) =>
  R(4, 3, 68, 53, 'gf') +
  R(6, 6, 33, 47, 'gt') +
  R(33, 6, 37, 47, 'nf') +
  (k ? R(37, 10, 29, 39, 'gla') + shine(37, 10, 29, 39) : '') +
  (k > 1 ? D('M10 26H33M10 38H33', 'th') + D('M37 26H66M37 38H66', 'hd') : '');
def('posDeska', () => kridlo(0));
def('posZrc', () => kridlo(1));
def('posSklo', () => kridlo(2));
def(
  'vypln',
  cab(() => R(9.6, 3.6, 56.8, 51.8, 'nf')),
);
def(
  'otevrena',
  cab((c) => obsah(c) + R(7.4, 1.6, 61.2, 55.8, 'nda')),
);
def(
  'jenDv',
  cab(
    () =>
      R(9.6, 3.6, 56.8, 25, 'nf') +
      R(9.6, 30.4, 56.8, 25, 'nf') +
      R(57, 20, 2.2, 6, 'hf', 1) +
      R(57, 33, 2.2, 6, 'hf', 1) +
      D('M4 29.5H72', 'dm'),
  ),
);
def(
  'nezavis',
  cab(
    (c) => c.post(38, 'g') + R(9.6, 3.6, 36, 51.8, 'nf') + R(47, 3.6, 19.4, 51.8, 'gf') + D('M38 4V55', 'hd'),
  ),
);
def(
  'integr',
  cab(
    () =>
      R(9.6, 3.6, 56.8, 51.8, 'nf') +
      R(9.6, 3.6, 56.8, 7, 'nt') +
      R(24, 13.5, 28, 2.2, 'hf', 1) +
      E(38, 36, 11, 11, 'hd'),
  ),
);

const pant = (k: string) => () => {
  let s = R(20, 4, 9, k === 'vlozeny' ? 48 : 38, 'cut') + R(29, 4, 40, 4, 'cut');
  if (k === 'nalozeny') s += R(20, 43.5, 52, 8.5, 'nf');
  if (k === 'polo') s += R(2, 43.5, 21.5, 8.5, 'gf') + R(25.5, 43.5, 47, 8.5, 'nf');
  if (k === 'vlozeny') s += R(31.5, 43.5, 41, 8.5, 'nf') + L(20, 52, 29, 52, 'nl2');
  return s;
};
def('pantN', pant('nalozeny'));
def('pantP', pant('polo'));
def('pantV', pant('vlozeny'));

for (const k of ['hladke', 'ramova', 'cep', 'sklo', 'lamely', 'celosklo'])
  def('st_' + k, () => frontStyle(k));
for (const k of ['madlo', 'knoflik', 'lista', 'tlacny', 'bez', 'tremen', 'knopek'])
  def('uch_' + k, () => handleOn(k));
def('vzhled', () => frontStyle('ramova', 21, 3, 34, 54) + R(49.6, 24, 2.4, 12, 'hf', 1));

const uchP = (x: number, y: number, w: number, hh: number, d: string) =>
  R(16, 4, 44, 52, 'gf') + R(x, y, w, hh, 'nf', 1.4) + D(d, 'dm');
def('uchSvis', () => uchP(50, 20, 3, 20, 'M53 46H60M53 43v6M60 43v6'));
def('uchNah', () => uchP(28, 12, 20, 3, 'M38 4v8M35 4h6'));
def('uchStr', () => uchP(28, 28.5, 20, 3, 'M38 4v24M35 4h6M38 32v24M35 56h6'));
def('uchDol', () => uchP(28, 45, 20, 3, 'M38 48v8M35 56h6'));
