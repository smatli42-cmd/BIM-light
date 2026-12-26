// Obrázky funkcí: samostatný čalouněný panel, sedák a opěrák mezi skříně, panel na stěnu (docs/navrh-menu-nabytku/kresby.js).
import { into, L, R, type PicSet } from './base.ts';
import { oblique, type Oblique } from './oblique.ts';
import { cushion } from './upholstery.ts';

export const PLACE: PicSet = {};
const def = into(PLACE);

const body = (f: (q: Oblique) => string) => {
  const q = oblique(13, 56, 0.4);
  return L(1, 56, 75, 56, 'flr') + q.box(0, 0, 0, 92, 56, 112, 'g') + f(q);
};
def('calDeska', () => body((q) => cushion('kosoctverce', ...q.p(2, 0, 110), 88 * 0.4, 108 * 0.4, 0.9)));
def('calPanel', () =>
  body(
    (q) =>
      q.box(22, -10, 42, 50, 10, 50, 'n') +
      cushion('kosoctverce', ...q.p(22, -10, 92), 50 * 0.4, 50 * 0.4, 0.8),
  ),
);

const between = (f: (q: Oblique) => string) => {
  const q = oblique(3, 55, 0.31);
  const s = (x: number) => q.box(x, 0, 0, 44, 45, 150, 'g') + q.ln([x, 0, 75], [x + 44, 0, 75], 'th');
  return L(1, 55, 75, 55, 'flr') + s(0) + f(q) + s(156);
};
def('sedakMezi', () => between((q) => q.box(44, 0, 34, 112, 45, 12, 'c')));
def('operakMezi', () =>
  between(
    (q) =>
      q.box(44, 37, 46, 112, 8, 70, 'c') +
      cushion('svisle', ...q.p(44, 37, 116), 112 * 0.31, 70 * 0.31, 0.8) +
      q.box(44, 0, 36, 112, 37, 10, 'g'),
  ),
);
def(
  'panelZed',
  () =>
    R(4, 3, 68, 47, 'wall') +
    L(1, 50, 75, 50, 'flr') +
    R(30, 13, 26, 26, 'ns', 2) +
    cushion('kosoctverce', 26, 10, 26, 26, 0.9),
);
