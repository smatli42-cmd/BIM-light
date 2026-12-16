// Parametrické tvary profilu (navrh-atyp-nabytek-2 3.2; převzato z trámů beam/profile.ts a zábradlí):
// obdélník (i plochá ocel), kruh, trubka, jekl, ovál, L, U, I. Obrys leží v x 0…b, y 0…h (kruh 0…d),
// otvor trubky a jeklu je kruh obrysu. Rozměry jsou parametry; nesmyslné tloušťky se sevřou.
import type { Contour, ProfileForm } from './types.ts';

export const PROFILE_FORMS: readonly ProfileForm[] = ['rect', 'round', 'tube', 'rhs', 'oval', 'l', 'u', 'i'];

export const PROFILE_FORM_NAMES: Readonly<Record<ProfileForm, string>> = {
  rect: 'obdélník / plochá ocel',
  round: 'kruh (plný)',
  tube: 'trubka',
  rhs: 'jekl',
  oval: 'ovál',
  l: 'L (úhelník)',
  u: 'U',
  i: 'I',
};

/** Rozměry tvaru v pořadí pro panel a AI (b šířka, h výška, d průměr, t stěna, tw stojina, tf pásnice). */
export const PROFILE_FORM_DIMS: Readonly<Record<ProfileForm, readonly string[]>> = {
  rect: ['b', 'h'],
  round: ['d'],
  tube: ['d', 't'],
  rhs: ['b', 'h', 't'],
  oval: ['b', 'h'],
  l: ['b', 'h', 't'],
  u: ['b', 'h', 'tw', 'tf'],
  i: ['b', 'h', 'tw', 'tf'],
};

export const PROFILE_DIM_NAMES: Readonly<Record<string, string>> = {
  b: 'šířka',
  h: 'výška',
  d: 'průměr',
  t: 'stěna',
  tw: 'stojina',
  tf: 'pásnice',
};

const rect = (x0: number, y0: number, x1: number, y1: number): Contour => ({
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
  bulges: [0, 0, 0, 0],
});

/** Kruh se středem (cx, cy): dva půloblouky proti směru hodin. */
const circle = (cx: number, cy: number, r: number): Contour => ({
  points: [
    { x: cx + r, y: cy },
    { x: cx - r, y: cy },
  ],
  bulges: [1, 1],
});

/** Obrys po směru hodin (otvor). */
const cw = (c: Contour): Contour => ({
  points: [...c.points].reverse(),
  bulges: c.points.length === 2 ? [-1, -1] : c.bulges.map(() => 0),
});

/** Ovál b × h: obdélník s půlkruhovými konci na kratší straně. */
function oval(b: number, h: number): Contour {
  if (Math.abs(b - h) < 1e-9) return circle(b / 2, h / 2, b / 2);
  if (b > h) {
    const r = h / 2;
    return {
      points: [
        { x: r, y: 0 },
        { x: b - r, y: 0 },
        { x: b - r, y: h },
        { x: r, y: h },
      ],
      bulges: [0, 1, 0, 1],
    };
  }
  const r = b / 2;
  return {
    points: [
      { x: b, y: r },
      { x: b, y: h - r },
      { x: 0, y: h - r },
      { x: 0, y: r },
    ],
    bulges: [0, 1, 0, 1],
  };
}

/** Polygon z bodů (úsečky). */
const poly = (pts: readonly [number, number][]): Contour => ({
  points: pts.map(([x, y]) => ({ x, y })),
  bulges: pts.map(() => 0),
});

const clampT = (t: number | undefined, max: number, def: number) =>
  Math.max(0.5, Math.min(t ?? def, Math.max(0.5, max)));

type Dims = Readonly<Record<string, number>>;

/** Tvary s tenkými stěnami (L, U, I) jako mnohoúhelník. */
function steelContour(form: 'l' | 'u' | 'i', b: number, h: number, dims: Dims): Contour {
  if (form === 'l') {
    const t = clampT(dims['t'], Math.min(b, h) - 0.5, 4);
    return poly([[0, 0], [b, 0], [b, t], [t, t], [t, h], [0, h]]); // prettier-ignore
  }
  const tw = clampT(dims['tw'], b - 0.5, 5);
  const tf = clampT(dims['tf'], h / 2 - 0.5, 7);
  if (form === 'u') return poly([[0, 0], [b, 0], [b, tf], [tw, tf], [tw, h - tf], [b, h - tf], [b, h], [0, h]]); // prettier-ignore
  const x0 = (b - tw) / 2;
  const x1 = x0 + tw;
  // prettier-ignore
  return poly([[0, 0], [b, 0], [b, tf], [x1, tf], [x1, h - tf], [b, h - tf], [b, h], [0, h], [0, h - tf],
    [x0, h - tf], [x0, tf], [0, tf]]);
}

/** Obrys parametrického tvaru (mm). */
export function paramContour(form: ProfileForm, dims: Dims): Contour {
  const b = Math.max(1, dims['b'] ?? dims['d'] ?? 40);
  const h = Math.max(1, dims['h'] ?? dims['d'] ?? 40);
  const d = Math.max(1, dims['d'] ?? 25);
  if (form === 'rect') return rect(0, 0, b, h);
  if (form === 'round') return circle(d / 2, d / 2, d / 2);
  if (form === 'oval') return oval(b, h);
  if (form === 'tube') {
    const t = clampT(dims['t'], d / 2 - 0.5, 2);
    return { ...circle(d / 2, d / 2, d / 2), holes: [cw(circle(d / 2, d / 2, d / 2 - t))] };
  }
  if (form === 'rhs') {
    const t = clampT(dims['t'], Math.min(b, h) / 2 - 0.5, 2);
    return { ...rect(0, 0, b, h), holes: [cw(rect(t, t, b - t, h - t))] };
  }
  return steelContour(form, b, h, dims);
}

/** Popis rozměrů („ovál 30 × 15“, „jekl 40 × 40 × 2“, „kruh ø 25“). */
export function paramLabel(form: ProfileForm, dims: Readonly<Record<string, number>>): string {
  const v = (k: string) => dims[k] ?? 0;
  if (form === 'round') return `kruh ø ${v('d')}`;
  if (form === 'tube') return `trubka ø ${v('d')} × ${v('t')}`;
  if (form === 'rhs') return `jekl ${v('b')} × ${v('h')} × ${v('t')}`;
  if (form === 'oval') return `ovál ${v('b')} × ${v('h')}`;
  if (form === 'rect') return `${v('b')} × ${v('h')}`;
  return `${form.toUpperCase()} ${v('b')} × ${v('h')}`;
}
