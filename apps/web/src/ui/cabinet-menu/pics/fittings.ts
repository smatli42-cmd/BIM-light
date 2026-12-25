// Obrázky funkcí: kování a doplňky – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pairs, pg, n1, R, L, D, E, shine, same, type PicSet } from './base.ts';
import { cab } from './cabinet.ts';
import { oblique } from './oblique.ts';
import { topWith } from './furniture.ts';

export const FITTINGS: PicSet = {};
const def = into(FITTINGS);
/** Kus na zdi a prkno vyčnívající ze zdi ve výšce y. */
export const onWall = (extra: string) => R(0, 0, 76, 60, 'wall') + extra;
export const plank = (y: number, k: string) => {
  const q = oblique(8, y, 0.36);
  return q.box(0, -44, 0, 150, 44, 7, k);
};
def('konzole', () =>
  onWall([22, 50].map((x) => D(`M${x} 26v20M${x} 28l-9 6`, 'tubn')).join('') + plank(26, 'g')),
);
def('konzoleV', () =>
  onWall([22, 50].map((x) => D(`M${x} 27v18c0 -10 -4 -14 -12 -13`, 'tubn')).join('') + plank(26, 'g')),
);
def('trny', () =>
  onWall(plank(34, 'g') + [16, 30, 46, 60].map((x) => L(x + 3, 30, x - 5, 36, 'tubd')).join('')),
);
def(
  'hacky',
  () =>
    R(6, 4, 64, 52, 'gf') +
    [20, 38, 56].map((x) => E(x, 20, 3, 3, 'nf') + D(`M${x} 22v8c0 6 -7 6 -7 0`, 'tubn')).join(''),
);
def(
  'vesLista',
  () =>
    R(6, 4, 64, 52, 'gf') +
    R(12, 17, 52, 6, 'nf', 1.4) +
    [20, 32, 44, 56].map((x) => D(`M${x} 23v5c0 4 -5 4 -5 0`, 'tubn')).join(''),
);
def(
  'zrcadlo',
  () =>
    R(6, 4, 64, 52, 'gf') +
    R(22, 9, 32, 42, 'gla') +
    shine(22, 9, 32, 42) +
    pairs([27, 9], [49, 9], [27, 51], [49, 51])
      .map(([x, y]) => R(x - 2, y - 1.5, 4, 3, 'nf'))
      .join(''),
);
def('policka', () => {
  const q = oblique(16, 34, 0.36);
  return R(6, 4, 64, 52, 'gf') + q.box(0, -40, 0, 124, 40, 7, 'n');
});
def('kolecka', () => {
  const q = oblique(12, 44, 0.36);
  return (
    q.box(0, 0, 0, 120, 62, 92, 'g') +
    [15, 52]
      .map((x) => R(x - 1.5, 44, 7, 4, 'ns') + E(x + 2, 51, 4.6, 4.6, 'nf') + E(x + 2, 51, 1.5, 1.5, 'nt'))
      .join('') +
    L(1, 56, 75, 56, 'flr')
  );
});
def('nozky', () => {
  const q = oblique(12, 44, 0.36);
  return (
    q.box(0, 0, 0, 120, 62, 92, 'g') +
    [14, 50]
      .map((x) =>
        pg(
          [
            [x, 44],
            [x + 5, 44],
            [x + 4, 56],
            [x + 1, 56],
          ],
          'nf',
        ),
      )
      .join('') +
    pg(
      [
        [62, 38],
        [66, 36],
        [65, 48],
        [63, 48],
      ],
      'ns',
    ) +
    L(1, 56, 75, 56, 'flr')
  );
});
def(
  'led',
  cab((c) => {
    const y = 26;
    const a = c.P(c.a, y + 2.6, 0.12),
      b = c.P(c.c, y + 2.6, 0.12);
    return (
      pg([a, b, [b[0] - 3, 52], [a[0] + 3, 52]], 'glow') +
      c.shelf(y, 'g') +
      L(a[0], a[1] + 0.6, b[0], b[1] + 0.6, 'ledl')
    );
  }),
);
def('kovani', same(FITTINGS, 'hacky'));
def('pruchodka', () =>
  topWith((q) => {
    const c = q.p(110, 60, 10);
    return (
      E(c[0], c[1], 7, 4.4, 'nf') +
      E(c[0], c[1], 4.4, 2.6, 'hole2') +
      D(`M${n1(c[0])} ${n1(c[1])}c2 -8 8 -10 14 -8`, 'tubd')
    );
  }),
);
def('blokZas', () =>
  topWith(
    (q) =>
      q.box(44, 52, 10, 66, 16, 16, 'n') +
      [54, 74, 94]
        .map((x) => {
          const c = q.p(x, 52, 18);
          return E(c[0], c[1], 2, 2, 'nt');
        })
        .join(''),
  ),
);
def('zasPod', () => {
  const q = oblique(6, 30, 0.34);
  return (
    q.box(0, 0, 0, 160, 80, 8, 'g') +
    q.box(30, -26, -22, 74, 60, 18, 'n') +
    R(q.p(56, -26, 0)[0], q.p(0, -26, -12)[1], 8, 2, 'hf', 1) +
    D('M9 30V56M56 30V56', 'legg')
  );
});
def('zlab', () => {
  const q = oblique(6, 30, 0.34);
  return (
    q.box(0, 0, 0, 160, 80, 8, 'g') + q.box(22, 40, -26, 112, 18, 14, 'n') + D('M9 30V56M56 30V56', 'legg')
  );
});
def('zasBok', () => {
  const q = oblique(10, 55, 0.38);
  const a = q.p(100, 14, 62),
    b = q.p(100, 44, 62),
    c = q.p(100, 44, 92),
    d = q.p(100, 14, 92),
    m = q.p(100, 29, 77);
  return q.box(0, 0, 0, 100, 74, 122, 'g') + pg([a, b, c, d], 'nf') + E(m[0], m[1], 2.4, 3.4, 'nt');
});
def('pr_dalsi', () => D('M24 14h28v8h-10v22h10v8H24v-8h10V22H24Z', 'nda') + D('M61 10v10M56 15h10', 'nl2'));
def('predmet', () =>
  topWith(
    (q) =>
      q.box(30, 40, 10, 44, 26, 28, 'n') +
      E(...q.p(118, 46, 22), 6, 6, 'nf') +
      R(q.p(118, 46, 10)[0] - 1, q.p(118, 46, 22)[1] + 4, 2, 6, 'ns'),
  ),
);
