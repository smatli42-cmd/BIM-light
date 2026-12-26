// Šablony profilů (navrh-atyp-nabytek-2 3.2, převzato z A3a do ED5): z nich vzniká profil projektu (kopie
// s odkazem na knihovnu, základ 21). Ovál šatní tyče, kruh, trubka, jekly, plochá ocel a vlys rámových dvířek
// s drážkou pro výplň (kreslený: obrys se při vzniku nakreslí do bloku Editoru 2D). A3b: profil hrany desky
// (pás hrany: x0 napojení na desku, x1 líc hrany, y přes tloušťku 18 mm) a tvarovaný sokl (bod vložení
// = zadní spodní roh, x ven od skříně). A3d: lamely obkladu (obdélník a půlkruh).
import type { Vec2 } from '../geometry/index.ts';
import type { LibraryRef } from '../model/types.ts';
import type { Contour, ParamShape } from './types.ts';

/** Tvar šablony: parametrický, nebo obrys, který se nakreslí do bloku. */
export type TemplateShape = ParamShape | { readonly kind: 'drawn'; readonly contour: Contour };

export const PROFILE_LIBRARY = 'bim-light-profily';

export interface ProfileTemplate {
  readonly key: string;
  readonly name: string;
  readonly shape: TemplateShape;
  /** Bod vložení kresleného profilu; chybí = střed obalu. */
  readonly origin?: Vec2;
}

const pts = (list: readonly [number, number][], bulges: readonly number[] = []) => ({
  points: list.map(([x, y]) => ({ x, y })),
  bulges: list.map((_, i) => bulges[i] ?? 0),
});

/** Vyboulení čtvrtoblouku (90° proti směru hodin). */
const Q = Math.tan(Math.PI / 8);

export const PROFILE_TEMPLATES: readonly ProfileTemplate[] = [
  {
    key: 'oval-30x15',
    name: 'Ovál 30 × 15 (na výšku)',
    shape: { kind: 'param', form: 'oval', dims: { b: 15, h: 30 } },
  },
  { key: 'round-25', name: 'Kruh ø 25', shape: { kind: 'param', form: 'round', dims: { d: 25 } } },
  {
    key: 'tube-25',
    name: 'Trubka ø 25 × 1,5',
    shape: { kind: 'param', form: 'tube', dims: { d: 25, t: 1.5 } },
  },
  {
    // Centrální noha stolu (A4): trubka ø 80 × 3 na patce z plechu.
    key: 'tube-80x3',
    name: 'Trubka ø 80 × 3',
    shape: { kind: 'param', form: 'tube', dims: { d: 80, t: 3 } },
  },
  {
    key: 'rhs-40x40',
    name: 'Jekl 40 × 40 × 2',
    shape: { kind: 'param', form: 'rhs', dims: { b: 40, h: 40, t: 2 } },
  },
  {
    // Šatní tyč z hranatého profilu (maketa-menu-nabytku, Nastavit tyč).
    key: 'rhs-30x15',
    name: 'Jekl 30 × 15 × 1,5',
    shape: { kind: 'param', form: 'rhs', dims: { b: 15, h: 30, t: 1.5 } },
  },
  {
    key: 'rhs-60x30',
    name: 'Jekl 60 × 30 × 2',
    shape: { kind: 'param', form: 'rhs', dims: { b: 60, h: 30, t: 2 } },
  },
  // Dřevěná noha a lub stolu (připomínka uživatele 2026-12-26 / nohy 2).
  {
    key: 'hranol-60x60',
    name: 'Dřevěný hranol 60 × 60',
    shape: { kind: 'param', form: 'rect', dims: { b: 60, h: 60 } },
  },
  {
    key: 'hranol-80x80',
    name: 'Dřevěný hranol 80 × 80',
    shape: { kind: 'param', form: 'rect', dims: { b: 80, h: 80 } },
  },
  {
    key: 'flat-40x8',
    name: 'Plochá ocel 40 × 8',
    shape: { kind: 'param', form: 'rect', dims: { b: 40, h: 8 } },
  },
  {
    key: 'vlys-70x20',
    name: 'Vlys 70 × 20 s drážkou',
    // Průřez vlysu: líc 70 mm, tloušťka 20 mm, drážka 8 × 10 mm uprostřed tloušťky na vnitřní hraně (x = 70).
    shape: {
      kind: 'drawn',
      contour: pts([
        [0, 0],
        [70, 0],
        [70, 6],
        [60, 6],
        [60, 14],
        [70, 14],
        [70, 20],
        [0, 20],
      ]),
    },
  },
  {
    key: 'hrana-r3',
    name: 'Hrana R3',
    // Pás hrany 3 mm: líc hrany x = 3, zaoblení R3 nahoře i dole, deska 18 mm (jiná tloušťka profil protáhne).
    shape: {
      kind: 'drawn',
      contour: pts(
        [
          [0, 0],
          [3, 3],
          [3, 15],
          [0, 18],
        ],
        [Q, 0, Q, 0],
      ),
    },
  },
  {
    key: 'sokl-tvarovany',
    name: 'Sokl tvarovaný',
    // Lišta soklu 100 × 22: rovný spodek, nahoře čtvrtoblouk R8 a ustoupený líc 14 mm; bod vložení vzadu dole.
    shape: {
      kind: 'drawn',
      contour: pts(
        [
          [0, 0],
          [22, 0],
          [22, 70],
          [14, 78],
          [14, 100],
          [0, 100],
        ],
        [0, 0, Q, 0, 0, 0],
      ),
    },
    origin: { x: 0, y: 0 },
  },
  // Lamely obkladu (A3d, průzkum navrh-atyp-a3d 1.2): šířka po dráze (x), hloubka ven od podkladu (y).
  {
    key: 'lamela-27x13',
    name: 'Lamela 27 × 13',
    shape: { kind: 'param', form: 'rect', dims: { b: 27, h: 13 } },
  },
  {
    key: 'lamela-40x20',
    name: 'Lamela 40 × 20',
    shape: { kind: 'param', form: 'rect', dims: { b: 40, h: 20 } },
  },
  // Čtvercová lamela (fronta-nalezu-2 PK-8).
  {
    key: 'lamela-20x20',
    name: 'Lamela 20 × 20',
    shape: { kind: 'param', form: 'rect', dims: { b: 20, h: 20 } },
  },
  {
    key: 'pulkulata-30',
    name: 'Půlkulatá lamela 30',
    // Půlkruh R 15: rovná strana na podkladu, oblouk ven.
    shape: {
      kind: 'drawn',
      contour: pts(
        [
          [0, 0],
          [30, 0],
        ],
        [0, 1],
      ),
    },
  },
];

export const profileTemplate = (key: string): ProfileTemplate | null =>
  PROFILE_TEMPLATES.find((t) => t.key === key) ?? null;

export const templateRef = (key: string): LibraryRef => ({
  libraryId: PROFILE_LIBRARY,
  itemId: key,
  version: 1,
});
