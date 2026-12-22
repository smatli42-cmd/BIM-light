// Obvod řad sestavy (navrh-nozky, etapa 2): sjednocení obdélníků řad na mřížce jejich souřadnic. Vrátí
// smyčky hran proti směru hodin (řada je vlevo) rozdělené tam, kde se mění vlastník hrany, s údajem, která
// strana které řady to je. Kouty, volné konce i ostrůvek tak vyjdou z jednoho tvaru.
import { across, rowSideOf, type Rect, type RowSide, type Side } from './row-sides.ts';

export interface OutlineRow {
  readonly rect: Rect;
  readonly turn: Side;
  /** Úseky čela bez soklu (spotřebič) po délce hrany v soustavě dílu. */
  readonly gaps?: readonly (readonly [number, number])[];
}

export interface OutlineEdge {
  /** Strana, kam hrana hledí. */
  readonly out: Side;
  /** Poloha hrany napříč a její rozsah po délce (od < do). */
  readonly at: number;
  readonly from: number;
  readonly to: number;
  /** Pořadí řady a její strana. */
  readonly row: number;
  readonly side: RowSide;
  /** Hrana leží v mezeře čela (spotřebič bez soklu). */
  readonly gap: boolean;
}

const EPS = 0.5;

/** Seřazené souřadnice bez opakování (do 0,5 mm). */
function ticks(vs: readonly number[]): number[] {
  const out: number[] = [];
  for (const v of [...vs].sort((a, b) => a - b))
    if (!out.length || v - (out[out.length - 1] as number) > EPS) out.push(v);
  return out;
}

const PRIORITY: readonly RowSide[] = ['front', 'back', 'left', 'right'];

interface Grid {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  readonly inside: (i: number, j: number) => boolean;
}

function gridOf(rows: readonly OutlineRow[]): Grid {
  const cut = (axis: 0 | 1) =>
    rows.flatMap((r) => (r.turn % 2 === axis ? (r.gaps ?? []).flatMap((g) => [...g]) : []));
  const xs = ticks([...rows.flatMap((r) => [r.rect.x0, r.rect.x1]), ...cut(0)]);
  const ys = ticks([...rows.flatMap((r) => [r.rect.y0, r.rect.y1]), ...cut(1)]);
  const inside = (i: number, j: number) => {
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
    if (x0 === undefined || x1 === undefined || y0 === undefined || y1 === undefined) return false;
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    return rows.some(({ rect: r }) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1);
  };
  return { xs, ys, inside };
}

/** Čí strana hrana je: řada, jejíž obdélník tu má svůj okraj (čelo má přednost před zády a boky). */
function ownerOf(rows: readonly OutlineRow[], out: Side, at: number, mid: number) {
  const hits = rows.flatMap((r, row) => {
    const [a, b] = across(r.rect, out);
    const edge = out === 0 ? r.rect.y0 : out === 1 ? r.rect.x1 : out === 2 ? r.rect.y1 : r.rect.x0;
    return Math.abs(edge - at) <= EPS && mid > a && mid < b ? [{ row, side: rowSideOf(r.turn, out) }] : [];
  });
  return hits.sort((p, q) => PRIORITY.indexOf(p.side) - PRIORITY.indexOf(q.side))[0];
}

interface Step extends OutlineEdge {
  readonly start: string;
  readonly end: string;
}

function stepsOf(rows: readonly OutlineRow[], g: Grid): Step[] {
  const out: Step[] = [];
  const add = (s: Side, i: number, j: number) => {
    const [x0, x1, y0, y1] = [g.xs[i], g.xs[i + 1], g.ys[j], g.ys[j + 1]] as [number, number, number, number];
    const [from, to] = s % 2 === 0 ? [x0, x1] : [y0, y1];
    const at = s === 0 ? y0 : s === 1 ? x1 : s === 2 ? y1 : x0;
    const mid = (from + to) / 2;
    const own = ownerOf(rows, s, at, mid);
    if (!own) return;
    const gap = own.side === 'front' && !!rows[own.row]?.gaps?.some(([a, b]) => mid > a && mid < b);
    const [a, b, c, d] = [`${i},${j}`, `${i + 1},${j}`, `${i + 1},${j + 1}`, `${i},${j + 1}`];
    const ends = [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ][s] as [string, string];
    out.push({ out: s, at, from, to, ...own, gap, start: ends[0], end: ends[1] });
  };
  for (let i = 0; i + 1 < g.xs.length; i++)
    for (let j = 0; j + 1 < g.ys.length; j++) {
      if (!g.inside(i, j)) continue;
      if (!g.inside(i, j - 1)) add(0, i, j);
      if (!g.inside(i + 1, j)) add(1, i, j);
      if (!g.inside(i, j + 1)) add(2, i, j);
      if (!g.inside(i - 1, j)) add(3, i, j);
    }
  return out;
}

/** Smyčky obvodu; první začíná hranou čela první řady. */
export function rowOutline(rows: readonly OutlineRow[]): OutlineEdge[][] {
  const rest = stepsOf(rows, gridOf(rows));
  // Obvod začíná čelem první řady zleva – pořadí dílců pak nezávisí na tvaru.
  const rank = (e: Step) => (e.row === 0 && e.side === 'front' ? 0 : 1);
  rest.sort((p, q) => rank(p) - rank(q));
  const loops: OutlineEdge[][] = [];
  while (rest.length) {
    const loop: Step[] = [];
    let step = rest.shift();
    while (step) {
      loop.push(step);
      const { end, out } = step;
      // V bodě, kde se dva obdélníky dotýkají rohem, se drží vlastní obrys (zatočí doleva).
      const next: Step[] = rest.filter((e) => e.start === end);
      const pick = next.find((e) => e.out === (out + 1) % 4) ?? next[0];
      if (pick) rest.splice(rest.indexOf(pick), 1);
      step = pick;
    }
    loops.push(loop);
  }
  return loops;
}
