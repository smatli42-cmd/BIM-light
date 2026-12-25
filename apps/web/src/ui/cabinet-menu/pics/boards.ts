// Obrázky funkcí: desky a tvary, čalounění – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pairs, pt, pg, n1, R, L, D, T, type PicSet } from './base.ts';
import { cab } from './cabinet.ts';
import { oblique } from './oblique.ts';
import { cushion } from './upholstery.ts';
import { bench } from './furniture.ts';

export const BOARDS: PicSet = {};
const def = into(BOARDS);
def(
  'volna',
  cab((c) => c.box(19, 26, 55, 29.4, 'n', 0.1, 0.9) + D('M37 34v10M32 39h10', 'nl2')),
);
def('desky', () => {
  const q = oblique(6, 40, 0.36);
  return (
    q.box(0, 0, 0, 150, 92, 9, 'n') +
    D(
      `M${pt(q.p(62, 60, 9))}L${pt(q.p(102, 60, 9))}L${pt(q.p(102, 30, 9))}L${pt(q.p(62, 30, 9))}Z`,
      'hole2',
    ) +
    D('M8 52C22 40 44 58 68 44', 'tubn')
  );
});
def(
  'obrys',
  () =>
    D('M7 14H50C64 14 69 26 69 34V50H7Z', 'nt') +
    D('M7 50v4h62v-4', 'ns') +
    pairs([7, 14], [50, 14], [69, 34], [69, 50], [7, 50])
      .map(([x, y]) => R(x - 1.9, y - 1.9, 3.8, 3.8, 'nod'))
      .join(''),
);
def('vyrez', () => {
  const q = oblique(6, 46, 0.36);
  const h = (z: number, c: string) =>
    pg([q.p(45, 28, z), q.p(105, 28, z), q.p(105, 64, z), q.p(45, 64, z)], c);
  return q.box(0, 0, 0, 150, 92, 9, 'g') + h(9, 'hole2');
});
def('vyrezT', () => {
  const q = oblique(6, 46, 0.36);
  const c = q.p(75, 46, 9);
  return (
    q.box(0, 0, 0, 150, 92, 9, 'g') +
    D(`M${n1(c[0] - 15)} ${n1(c[1] + 3)}c-2 -9 10 -10 16 -7s16 -3 16 4s-12 8 -18 7s-12 3 -14 -4Z`, 'hole2')
  );
});
def('rozdelit', () => {
  const q = oblique(5, 46, 0.36);
  return (
    q.box(0, 0, 0, 68, 92, 9, 'g') +
    q.box(84, 0, 0, 68, 92, 9, 'n') +
    D(`M${pt(q.p(76, -14, 0))}L${pt(q.p(76, 108, 9))}`, 'dm')
  );
});
def(
  'hrana',
  () =>
    D('M4 20H52c9 0 13 5 13 12s-4 12 -13 12H4', 'cut') +
    D('M50 20c10 0 15 5 15 12s-5 12 -15 12', 'nl3') +
    T(26, 36, 'R3', 'tx'),
);
def(
  'ohyb',
  () =>
    D('M8 46V20C8 8 30 4 44 8c16 4 24 12 24 22v18c0 -10 -8 -18 -24 -22c-14 -4 -36 0 -36 12', 'nf') +
    D('M8 20C8 8 30 4 44 8c16 4 24 12 24 22', 'nl') +
    D('M8 46C8 34 30 30 44 34c16 4 24 10 24 14', 'flr0'),
);
def('lamely', () => {
  const q = oblique(10, 55, 0.4);
  let s = q.box(0, 8, 0, 128, 8, 118, 'g');
  for (let i = 0; i < 9; i++) s += q.box(3 + i * 14, 0, 0, 7, 8, 118, 'n');
  return s;
});
def('listaK', () => {
  const q = oblique(14, 53, 0.36);
  return q.box(0, 0, 8, 110, 60, 125, 'g') + q.box(-4, -4, 0, 118, 66, 13, 'n');
});
def(
  'listaD',
  () =>
    D('M6 46C14 16 30 52 42 28S62 10 70 14', 'mould') + D('M6 46C14 16 30 52 42 28S62 10 70 14', 'mouldi'),
);
def('trojuh', () => {
  const q = oblique(8, 26, 0.36);
  return (
    q.box(0, 0, 0, 150, 60, 9, 'g') +
    pg(
      [
        [20, 26],
        [20, 54],
        [48, 26],
      ],
      'nf',
    ) +
    pg(
      [
        [20, 26],
        [20, 54],
        [16.4, 51],
        [16.4, 26],
      ],
      'ns',
    )
  );
});
def('navstev', () => {
  const q = oblique(6, 55, 0.31);
  return (
    q.box(0, 20, 0, 170, 50, 78, 'g') +
    q.box(-3, 16, 78, 176, 56, 6, 'g') +
    q.box(6, 8, 84, 158, 8, 24, 'g') +
    q.box(-4, -2, 108, 180, 32, 7, 'n')
  );
});

for (const k of ['hladke', 'lem', 'svisle', 'vodorovne', 'ctverce', 'kosoctverce', 'usak'])
  def('ca_' + k, () => cushion(k, 7, 6, 62, 48));
def('calouneni', () => bench('kosoctverce'));
def('sedak', () => bench('svisle', false));
def('operak', () => {
  const q = oblique(7, 54, 0.33);
  return (
    q.box(0, 0, 0, 160, 50, 34, 'g') +
    q.box(0, 44, 34, 160, 8, 66, 'g') +
    cushion('svisle', q.p(3, 44, 98)[0], q.p(3, 44, 98)[1], 154 * 0.33, 60 * 0.33, 0.8)
  );
});
