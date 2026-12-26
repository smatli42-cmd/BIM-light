// Obrázky funkcí: Vnitřek (příčky, police, šatní tyče) – podle schválené makety (docs/navrh-menu-nabytku/kresby.js).
import { into, pt, n1, R, L, D, E, arr, type PicSet } from './base.ts';
import { cab, hanger, type Cab } from './cabinet.ts';
import { railSection } from './parts.ts';

export const INSIDE: PicSet = {};
const def = into(INSIDE);
def(
  'vnitrek',
  cab((c) => c.post(34, 'n') + c.shelf(22, 'n', 35.3) + c.shelf(38, 'n', 35.3)),
);
def(
  'pricka',
  cab((c) => c.post(38, 'n')),
);
def(
  'policeP',
  cab((c) => c.shelf(33, 'n')),
);
def(
  'policeN',
  cab(
    (c) =>
      [12, 20, 28, 36, 44]
        .map((y) => {
          const [a, b] = [c.P(c.a, y, 0.25), c.P(c.c, y, 0.25)];
          return E(...a, 0.9, 0.9, 'dot') + E(...b, 0.9, 0.9, 'dot');
        })
        .join('') +
      c.shelf(36, 'n') +
      arr(c.cx, 14, c.cx, 32),
  ),
);
def(
  'policeCast',
  cab((c) => c.post(47, 'g') + c.shelf(34, 'n', 28, 45.7) + D('M28 28v-6M45.7 28v-6M28 24h17.7', 'dm')),
);
def(
  'policeL',
  cab((c) => c.post(42, 'g') + c.shelf(34, 'n', c.a, 40.7)),
);
def(
  'policePr',
  cab((c) => c.post(34, 'g') + c.shelf(34, 'n', 35.3)),
);
def(
  'policeObe',
  cab((c) => c.post(38, 'g') + c.shelf(34, 'n', c.a, 36.7) + c.shelf(34, 'n', 39.3)),
);
def(
  'policeV',
  cab((c) => c.shelf(20, 'g') + c.shelf(37, 'n', c.a + 1, c.c - 1, -0.42) + arr(c.cx, 47, c.cx, 56, 0)),
);
const tyc = (c: Cab) => {
  const [a, b] = [c.P(c.a, 11, 0.45), c.P(c.c, 11, 0.45)];
  return L(...a, ...b, 'rod') + E(...a, 1.6, 2.6, 'nf') + E(...b, 1.6, 2.6, 'nf');
};
def(
  'tyc',
  cab((c) => [24, 33, 43, 52].map((x) => hanger(x, 12.6, 1)).join('') + tyc(c)),
);
def(
  'tycV',
  cab((c) => {
    const a = c.P(38, 8, 0.9);
    return (
      hanger(38, 13, 1.15) + D(`M${n1(a[0] - 3)} ${n1(a[1])}h6l3 -4.5h-12Z`, 'nf') + arr(48, 14, 53, 21, 0)
    );
  }),
);
def(
  'tyc2',
  cab(
    (c) =>
      [26, 38, 50].map((x) => hanger(x, 11.5, 0.75)).join('') +
      L(c.P(c.a, 10.5, 0.45)[0], 12.5, c.P(c.c, 10.5, 0.45)[0], 12.5, 'rodg') +
      [26, 38, 50].map((x) => hanger(x, 33.5, 0.75)).join('') +
      L(c.P(c.a, 30, 0.45)[0], 33, c.P(c.c, 30, 0.45)[0], 33, 'rod'),
  ),
);
def(
  'zdvojit',
  cab((c) => c.box(34.6, c.b, 37.4, c.e, 'g') + c.box(38.6, c.b, 41.4, c.e, 'n')),
);
def(
  'kratka',
  cab((c) => c.shelf(28, 'g') + c.post(38, 'n', 30.6)),
);
def(
  'vice',
  cab((c) => c.post(28.5, 'n') + c.post(47.5, 'n')),
);
def(
  'srovnat',
  cab(
    (c) =>
      c.post(29.5, 'g') +
      c.post(46.5, 'g') +
      arr(13, 31, 27, 31) +
      arr(31.5, 31, 44.5, 31) +
      arr(49, 31, 63, 31),
  ),
);
def(
  'sloucit',
  cab((c) => R(36.6, c.b, 2.8, c.e - c.b, 'nda') + arr(20, 30, 32, 30, 0) + arr(56, 30, 44, 30, 0)),
);
def(
  'zadaBez',
  cab(
    (c) =>
      c.shelf(33, 'g') +
      D(
        `M${pt(c.P(c.a, c.b, 1))}L${pt(c.P(c.c, c.e, 1))}M${pt(c.P(c.c, c.b, 1))}L${pt(c.P(c.a, c.e, 1))}`,
        'nl2',
      ),
  ),
);
// Profil tyče: skutečný řez v poměru.
for (const kind of ['oval', 'kruh', 'trubka', 'jekl', 'vlastni']) def(`rez_${kind}`, () => railSection(kind));
