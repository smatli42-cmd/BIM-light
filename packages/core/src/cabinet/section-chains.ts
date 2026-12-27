// Řetězové automatické kóty skříně po dílcích (výkres kusu, STAV-nabytek 82): volba pohledu / řezu
// `cabinetChains` (výchozí vypnuto – rozhodnutí uživatele 2026-12-11 – 5 a koordinátora 2026-12-12).
// 1. řada: hrany dílců korpusu (boky, příčky, dno, police, strop, sokl); 2. řada: čela – u stejného dělení
// (všechna čela stejně široká / vysoká přes celý kus) text „1/n“ místo čísla, jako ve vzoru výkresu uživatele (3a).
// Co na pohledu zvenku není vidět (vnitřek zásuvek), patří do řezu; spáry čel se nekótují.
import type { Vec2 } from '../geometry/index.ts';
import type { BoardRole } from './types.ts';

export interface SheetRect {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface ChainBoard {
  /** null = noha nebo lub stolu. */
  readonly role: BoardRole | null;
  readonly r: SheetRect & { readonly near: number; readonly far: number };
}

export interface ChainDim {
  readonly key: string;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly vertical: boolean;
  readonly text: string | null;
}

const FRONTS: ReadonlySet<BoardRole | null> = new Set(['door', 'drawerFront']);
/** Nejširší spára mezi čely (mm); kótují se čela, ne spáry. */
const JOINT = 10;

/** Různé hodnoty v celých mm (sousední do 0,5 mm sloučí), seřazené. */
function uniq(vs: readonly number[]): number[] {
  const all = vs.map((x) => Math.round(x)).sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x > (all[i - 1] as number));
}

interface ChainRow {
  readonly key: string;
  readonly vertical: boolean;
  readonly at: number;
  /** Hrany, mezi kterými řada kótuje. */
  readonly stops: readonly number[];
  /** Hrany všech dílců řady: dávají klíč úseku, aby smazaná kóta zůstala smazaná, i když se jiné vynechají. */
  readonly all: readonly number[];
  readonly text?: (a: number, b: number) => string | null;
  /** Úsek, který se nekótuje (spára čel). */
  readonly skip?: (a: number, b: number) => boolean;
}

/** Úseky mezi hodnotami jako kóty; klíč = pořadí úseku mezi všemi hranami, u sloučeného „od-do“. */
function chainOf({ key, vertical, at, stops, all, text, skip }: ChainRow): ChainDim[] {
  const p = (t: number) => (vertical ? { x: at, y: t } : { x: t, y: at });
  return stops.slice(1).flatMap((b, k) => {
    const a = stops[k] as number;
    if (skip?.(a, b)) return [];
    const [i, j] = [all.indexOf(a), all.indexOf(b) - 1];
    const id = i === j ? `${i}` : `${i}-${j}`;
    return [{ key: `${key}/${id}`, a: p(a), b: p(b), vertical, text: text?.(a, b) ?? null }];
  });
}

/** „1/n“ pro úsek, který je celé čelo, když jsou všechna čela ve směru stejně velká a vyplní celý rozměr. */
function fraction(sizes: readonly Span[], whole: number) {
  const n = sizes.length;
  const len = (s: Span) => s[1] - s[0];
  const first = sizes[0];
  const fills = sizes.reduce((sum, s) => sum + len(s), 0) >= whole - (n + 1) * JOINT;
  const same = !!first && n > 1 && fills && sizes.every((s) => Math.abs(len(s) - len(first)) <= 1);
  return (a: number, b: number) =>
    same && sizes.some(([x, y]) => Math.abs(x - a) <= 1 && Math.abs(y - b) <= 1) ? `1/${n}` : null;
}

/** Směr pohledu na skříň: z čela, z boku, shora. */
export type ChainSide = 'čelo' | 'bok' | 'shora';

type Span = readonly [number, number];

/** Leží dílec na výkrese celý za čely zásuvek? Pak z něj na pohledu není nic vidět. */
function behindDrawers(b: ChainBoard, fronts: readonly ChainBoard[]): boolean {
  const over = fronts.filter((x) => x.role === 'drawerFront' && x.r.far <= b.r.near + 0.5);
  const inside = (u: number, z: number) =>
    over.some(({ r }) => u >= r.u0 - JOINT && u <= r.u1 + JOINT && z >= r.z0 - JOINT && z <= r.z1 + JOINT);
  const grid = [0, 0.25, 0.5, 0.75, 1];
  const { u0, u1, z0, z1 } = b.r;
  return (
    over.length > 0 && grid.every((i) => grid.every((j) => inside(u0 + (u1 - u0) * i, z0 + (z1 - z0) * j)))
  );
}

/** Sloupce čel nad sebou s různým dělením po výšce; stejné dělení jednou. */
function stacks(fronts: readonly ChainBoard[]): Span[][] {
  const by = new Map<string, Span[]>();
  for (const { r } of [...fronts].sort((p, q) => p.r.u0 - q.r.u0 || p.r.z0 - q.r.z0)) {
    const k = `${Math.round(r.u0)}:${Math.round(r.u1)}`;
    by.set(k, [...(by.get(k) ?? []), [Math.round(r.z0), Math.round(r.z1)]]);
  }
  const all = [...by.values()].map(uniqBy);
  return all.filter((x, i) => all.findIndex((y) => String(y) === String(x)) === i);
}

/** Svislé řady čel: první dělení vlevo (řada 2), další sloupce s jiným dělením vpravo od kusu. */
function frontColumns(
  fronts: readonly ChainBoard[],
  box: SheetRect,
  row: (n: number) => number,
  side: ChainSide,
): ChainDim[] {
  const all = uniq([box.z0, box.z1, ...fronts.flatMap((b) => [b.r.z0, b.r.z1])]);
  const joint = (a: number, b: number) => b - a <= JOINT;
  // Dvířka vedle zásuvek dělení nemají: jejich výška je v řadě zásuvek.
  const split = stacks(fronts).filter((x) => x.length > 1);
  const columns = split.length ? split : stacks(fronts).slice(0, 1);
  const used = new Set<string>();
  return columns.flatMap((sizes, i) =>
    chainOf({
      ...{ key: 'čela-v', vertical: true, all, skip: joint },
      at: i ? box.u1 + row(i) : box.u0 - row(2),
      stops: uniq([box.z0, box.z1, ...sizes.flat()]),
      text: side === 'shora' ? () => null : fraction(sizes, box.z1 - box.z0),
    }).map((d) => {
      const key = used.has(d.key) ? `${d.key}/${i}` : d.key;
      used.add(key);
      return { ...d, key };
    }),
  );
}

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
  const fronts = boards.filter((b) => FRONTS.has(b.role));
  const body = boards.filter((b) => !FRONTS.has(b.role));
  const outside = boards.every((b) => b.r.near >= -0.5);
  const seen = outside ? body.filter((b) => b.role !== 'drawerBox') : body;
  // Svisle dělí zásuvky jejich čela; šířky přihrádek (450, 1296) zůstanou i za nimi.
  const levels = outside ? seen.filter((b) => !behindDrawers(b, fronts)) : seen;
  const across = (bs: readonly ChainBoard[]) =>
    uniq([box.u0, box.u1, ...bs.flatMap((b) => [b.r.u0, b.r.u1])]);
  const up = (bs: readonly ChainBoard[]) => uniq([box.z0, box.z1, ...bs.flatMap((b) => [b.r.z0, b.r.z1])]);
  // Čela vedle sebe (stejný spodek) dávají dělení po šířce.
  const wide =
    side === 'bok' ? [] : uniqBy(fronts.map((b): Span => [Math.round(b.r.u0), Math.round(b.r.u1)]));
  const columns = fronts.length ? frontColumns(fronts, box, row, side) : [];
  // Skříňka celá za zásuvkami: řada dílců by jen zopakovala řadu čel.
  const ends = new Set(columns.flatMap((d) => [d.a.y, d.b.y]));
  const same = up(levels).every((z) => ends.has(z));
  // Řada s jediným úsekem by jen zopakovala celkovou míru.
  const parts = (key: string, vertical: boolean, at: number, stops: number[], all: number[]) =>
    stops.length > 2 ? chainOf({ key, vertical, at, stops, all }) : [];
  return [
    ...parts('dílce-š', false, box.z0 - row(1), across(seen), across(body)),
    ...(same ? [] : parts('dílce-v', true, box.u0 - row(1), up(levels), up(body))),
    ...(fronts.length
      ? chainOf({
          ...{
            key: 'čela-š',
            vertical: false,
            at: box.z0 - row(2),
            stops: across(fronts),
            all: across(fronts),
          },
          text: fraction(wide, box.u1 - box.u0),
          skip: (a, b) => side === 'čelo' && b - a <= JOINT,
        })
      : []),
    ...columns,
  ];
}

const uniqBy = (xs: readonly Span[]): Span[] =>
  xs.filter((x, i) => xs.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i);
