// Obrázky funkcí: druhy nábytku (šedé, bez modré) – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pairs, R, L, D, E, same, type PicSet } from './base.ts';
import { cab, hanger, type Cab, type CabOpts } from './cabinet.ts';
import { oblique } from './oblique.ts';
import { tableOf, bench } from './furniture.ts';
import { onWall, plank } from './fittings.ts';
import { BOARDS } from './boards.ts';
import { BUILTINS } from './builtins.ts';
import { underRoof } from './sheets.ts';
import { TABLES } from './tables.ts';

export const KINDS: PicSet = {};
const def = into(KINDS);
const druh = (f: (c: Cab) => string, o: CabOpts = {}) => cab(f, { y0: 2, y1: 57, ...o });
const dv = (x0: number, y0: number, x1: number, y1: number, h?: 'l' | 'r') =>
  R(x0, y0, x1 - x0, y1 - y0, 'gf') +
  (h
    ? R(h === 'l' ? x0 + 2.2 : x1 - 3.8, (y0 + y1) / 2 - 4, 1.6, 8, 'hn2')
    : R((x0 + x1) / 2 - 5, (y0 + y1) / 2 - 0.8, 10, 1.6, 'hn2'));
def(
  'd_prazdny',
  druh(() => '', { x0: 18, x1: 58 }),
);
def(
  'd_satni',
  druh(
    (c) =>
      c.post(38, 'g') +
      c.shelf(12, 'g') +
      hanger(23, 17, 0.8) +
      hanger(30, 17, 0.8) +
      L(c.a + 2, 16.5, 36, 16.5, 'rodg') +
      c.shelf(26, 'g', 39.3) +
      c.shelf(38, 'g', 39.3),
    { x0: 14, x1: 62 },
  ),
);
def(
  'd_dvirka',
  () =>
    R(18, 2, 40, 55, 'gf') + dv(18, 2, 37.5, 53, 'r') + dv(38.5, 2, 58, 53, 'l') + L(1, 57, 75, 57, 'flr'),
);
def('d_komoda', () => {
  const q = oblique(10, 56, 0.4);
  let s = q.box(0, 0, 0, 112, 46, 84, 'g');
  [0, 1, 2].forEach((i) => (s += R(11, 24 + i * 10.6, 43, 9.4, 'gf') + R(27, 28 + i * 10.6, 11, 1.6, 'hn2')));
  return s;
});
def('d_kontejner', () => {
  const kolo = (x: number) => R(x, 51.5, 4.4, 4.4, 'hn2');
  return (
    L(8, 7, 68, 7, 'rodg') +
    oblique(22, 51, 0.4).box(0, 0, 0, 62, 40, 84, 'g') +
    [
      [18.6, 7],
      [26.6, 11],
      [38.6, 11],
    ]
      .map(([y = 0, h = 0]) => R(23, y, 23, h, 'gf') + R(30, y + 2.4, 9, 1.5, 'hn2'))
      .join('') +
    kolo(24) +
    kolo(40.6) +
    L(1, 56.5, 75, 56.5, 'flr')
  );
});
def('d_kuchS', () => {
  const q = oblique(12, 55, 0.4);
  return (
    q.box(4, 6, 0, 92, 44, 12, 'gd') +
    q.box(0, 0, 12, 100, 50, 72, 'g') +
    R(12.6, 22, 39, 9, 'gf') +
    R(12.6, 31.6, 39, 18, 'gf') +
    R(27, 25.5, 10, 1.6, 'hn2') +
    R(27, 35, 10, 1.6, 'hn2')
  );
});
def('d_drez', () => {
  const q = oblique(12, 55, 0.4);
  return (
    q.box(4, 6, 0, 92, 44, 12, 'gd') +
    q.box(0, 0, 12, 100, 50, 72, 'g') +
    dv(12.6, 22, 31.7, 49.6, 'r') +
    dv(32.3, 22, 51.4, 49.6, 'l') +
    D(`M34 ${15}v-8c0 -4 -7 -4 -7 0v2`, 'legg')
  );
});
def('d_kuchH', () => {
  const q = oblique(10, 42, 0.4);
  return (
    R(0, 0, 76, 60, 'wall') +
    q.box(0, 0, 0, 104, 34, 74, 'g') +
    dv(10.6, 13, 30.5, 41.5, 'r') +
    dv(31.1, 13, 51, 41.5, 'l')
  );
});
def('d_podkrovi', underRoof(''));
def(
  'd_regal',
  druh((c) => c.shelf(14, 'g') + c.shelf(27, 'g') + c.shelf(40, 'g'), { x0: 20, x1: 56 }),
);
def('d_policeK', () =>
  onWall([22, 50].map((x) => D(`M${x} 26v18M${x} 28l-9 6`, 'legg')).join('') + plank(26, 'g')),
);
def('d_policeP', () => onWall(plank(34, 'g') + D('M12 50h44', 'th')));
def(
  'd_satniD',
  () =>
    R(14, 2, 48, 55, 'gf') +
    R(20, 8, 16, 34, 'gla') +
    [44, 52].map((x) => D(`M${x} 14v6c0 4 -5 4 -5 0`, 'legg')).join('') +
    L(1, 57, 75, 57, 'flr'),
);
def('d_stul', () => tableOf('frame', { bn: 'g' }));
def('d_stulJ', () => tableOf('legs', { bn: 'g', W: 176, k: 0.27 }));
def('d_stulK', () => tableOf('pedestal', { bn: 'g', shape: 'round' }));
def('d_stolek', () => tableOf('frame', { bn: 'g', H: 54, oy: 48 }));
def('d_lavice', () => bench('svisle'));
def('d_zidle', () => {
  const q = oblique(20, 56, 0.42);
  return (
    q.box(4, 40, 0, 5, 5, 96, 'g') +
    q.box(58, 40, 0, 5, 5, 96, 'g') +
    q.box(9, 41, 58, 49, 3, 34, 'g') +
    q.box(4, 2, 0, 5, 5, 44, 'g') +
    q.box(58, 2, 0, 5, 5, 44, 'g') +
    q.box(0, 0, 44, 67, 48, 6, 'g')
  );
});
def('d_predmety', () => {
  const q = oblique(6, 50, 0.4);
  return (
    q.box(0, 0, 0, 40, 40, 40, 'g') +
    E(...q.p(84, 20, 24), 9, 9, 'gf') +
    R(q.p(84, 0, 0)[0] + 3, q.p(0, 0, 14)[1], 2, 8, 'gf') +
    q.box(118, 0, 0, 26, 26, 74, 'g')
  );
});
def('d_pult', same(BOARDS, 'navstev'));
def('d_deska', same(BUILTINS, 'deskaVol'));
def('d_sestava', same(TABLES, 'sestava'));
def(
  'd_atyp',
  () =>
    R(6, 5, 64, 50, 'gf', 3) +
    pairs([11, 10], [31, 10], [51, 10], [11, 32], [31, 32], [51, 32])
      .map(([x, y], i) => R(x, y, 14, 18, i === 1 ? 'nf' : 'gt', 1))
      .join(''),
);
def(
  'd_vestavna',
  () =>
    R(4, 3, 68, 53, 'gf') +
    [20.7, 37.7, 54.7].map((x) => L(x, 3, x, 53, 'th')).join('') +
    D('M4 53H72', 'th') +
    L(1, 56, 75, 56, 'flr'),
);
