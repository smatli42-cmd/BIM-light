// Řetězové automatické kóty skříně po dílcích (výkres kusu, STAV-nabytek 82): volba pohledu / řezu
// `cabinetChains` (výchozí vypnuto – rozhodnutí uživatele 2026-12-11 – 5 a koordinátora 2026-12-12).
// 1. řada: hrany dílců korpusu (boky, příčky, dno, police, strop, sokl); 2. řada: čela – u stejného dělení
// (všechna čela stejně široká / vysoká) text „1/n“ místo čísla, jako ve vzoru výkresu uživatele (3a).
import type { Vec2 } from '../geometry/index.ts';
import type { BoardRole } from './types.ts';

export interface SheetRect {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface ChainBoard {
  readonly role: BoardRole;
  readonly r: SheetRect;
}

export interface ChainDim {
  readonly key: string;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly vertical: boolean;
  readonly text: string | null;
}

const FRONTS: ReadonlySet<BoardRole> = new Set(['door', 'drawerFront']);

/** Různé hodnoty v celých mm (sousední do 0,5 mm sloučí), seřazené. */
function uniq(vs: readonly number[]): number[] {
  const all = vs.map((x) => Math.round(x)).sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x > (all[i - 1] as number));
}

/** Úseky mezi hodnotami jako kóty; `text(a, b)` = text místo čísla (null = číslo). */
function chainOf(
  key: string,
  vertical: boolean,
  at: number,
  vs: number[],
  text: (a: number, b: number) => string | null = () => null,
): ChainDim[] {
  return vs.slice(1).map((b, i) => {
    const a = vs[i] as number;
    const [pa, pb] = vertical
      ? [
          { x: at, y: a },
          { x: at, y: b },
        ]
      : [
          { x: a, y: at },
          { x: b, y: at },
        ];
    return { key: `${key}/${i}`, a: pa, b: pb, vertical, text: text(a, b) };
  });
}

/** „1/n“ pro úsek, který je celé čelo, když jsou všechna čela ve směru stejně velká. */
function fraction(sizes: readonly [number, number][]) {
  const n = sizes.length;
  const len = (s: readonly [number, number]) => s[1] - s[0];
  const first = sizes[0];
  const same = !!first && n > 1 && sizes.every((s) => Math.abs(len(s) - len(first)) <= 1);
  return (a: number, b: number) =>
    same && sizes.some(([x, y]) => Math.abs(x - a) <= 1 && Math.abs(y - b) <= 1) ? `1/${n}` : null;
}

/** Směr pohledu na skříň: z čela, z boku, shora. */
export type ChainSide = 'čelo' | 'bok' | 'shora';

/**
 * Kóty po dílcích (řada 1) a po čelech (řada 2) – `row(n)` = odstup řady od skříně. Ve směru hloubky jsou čela
 * tloušťkou, ne dělením: dvě posuvná křídla za sebou mají číslo, ne „1/2“.
 */
export function chainDims(
  boards: readonly ChainBoard[],
  box: SheetRect,
  row: (n: number) => number,
  side: ChainSide,
): ChainDim[] {
  const body = boards.filter((b) => !FRONTS.has(b.role));
  const fronts = boards.filter((b) => FRONTS.has(b.role));
  const across = (bs: readonly ChainBoard[]) =>
    uniq([box.u0, box.u1, ...bs.flatMap((b) => [b.r.u0, b.r.u1])]);
  const up = (bs: readonly ChainBoard[]) => uniq([box.z0, box.z1, ...bs.flatMap((b) => [b.r.z0, b.r.z1])]);
  const fu = fronts.map((b) => [Math.round(b.r.u0), Math.round(b.r.u1)] as [number, number]);
  const fz = fronts.map((b) => [Math.round(b.r.z0), Math.round(b.r.z1)] as [number, number]);
  // Čela vedle sebe (stejný spodek) dávají dělení po šířce, nad sebou po výšce.
  const wide = side === 'bok' ? [] : uniqBy(fu);
  const tall = side === 'shora' ? [] : uniqBy(fz);
  return [
    ...chainOf('dílce-š', false, box.z0 - row(1), across(body)),
    ...chainOf('dílce-v', true, box.u0 - row(1), up(body)),
    ...(fronts.length ? chainOf('čela-š', false, box.z0 - row(2), across(fronts), fraction(wide)) : []),
    ...(fronts.length ? chainOf('čela-v', true, box.u0 - row(2), up(fronts), fraction(tall)) : []),
  ];
}

const uniqBy = (xs: readonly [number, number][]) =>
  xs.filter((x, i) => xs.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i);
