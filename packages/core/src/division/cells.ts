// Buňky plochy (návrh dělení ploch 3.4): nejmenší kusy úseku, které ohraničí dělicí čáry a hranice zón.
// D1 má jen svislé a vodorovné čáry, takže stačí mřížka ze všech poloh čar: sousední políčka mřížky se
// spojí, když mezi nimi neleží čára (jeden mechanismus pro konce na okraji, na zóně i na jiné čáře).
// Podpis buňky = strany čar, které ji ohraničují (`d1+` vpravo / nad čarou d1, `z0-` pod hranicí zóny 0);
// nezávisí na souřadnicích, takže prodloužení stěny ani posun okna díl nezmění (základ 14).
import { EPS, type RunExtent, type Seg } from './segments.ts';

/** Obdélník v rovině úseku (u, v). */
export interface CellRect {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
}

export interface Cell {
  /** Podpis (strany čar seřazené, oddělené mezerou); prázdný = celý úsek bez čar. */
  readonly key: string;
  /** Políčka mřížky buňky. */
  readonly rects: readonly CellRect[];
  /** Index zóny (pásu), ve které buňka leží. */
  readonly zone: number;
  /** Plocha políček (mm², bez odečtu otvorů). */
  readonly area: number;
}

export interface CellGrid {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  readonly cells: readonly Cell[];
  /** Buňka políčka [i, j] (sloupec, řada). */
  readonly at: readonly (readonly number[])[];
}

/** Seřazené různé hodnoty. */
function stops(values: readonly number[]): number[] {
  const s = [...values].sort((a, b) => a - b);
  return s.filter((x, i) => i === 0 || x - (s[i - 1] as number) > EPS);
}

const covers = (s: Seg, dir: 'v' | 'h', pos: number, mid: number) =>
  s.dir === dir && Math.abs(s.pos - pos) <= EPS && mid >= s.a - EPS && mid <= s.b + EPS;

/** Splňuje políčko stranu `term` (čára chybí = splněno, odkaz na neexistující čáru nic neomezí)? */
export function satisfies(r: CellRect, term: string, segs: ReadonlyMap<string, Seg>): boolean {
  const s = segs.get(term.slice(0, -1));
  if (!s) return true;
  const plus = term.endsWith('+');
  if (s.dir === 'v') {
    const mid = (r.v0 + r.v1) / 2;
    if (mid < s.a - EPS || mid > s.b + EPS) return false;
    return plus ? r.u0 >= s.pos - EPS : r.u1 <= s.pos + EPS;
  }
  const mid = (r.u0 + r.u1) / 2;
  if (mid < s.a - EPS || mid > s.b + EPS) return false;
  return plus ? r.v0 >= s.pos - EPS : r.v1 <= s.pos + EPS;
}

/** Leží buňka na všech stranách podpisu `sig`? */
export function cellMatches(cell: Cell, sig: string, segs: ReadonlyMap<string, Seg>): boolean {
  const terms = sig.split(' ').filter(Boolean);
  return cell.rects.every((r) => terms.every((t) => satisfies(r, t, segs)));
}

function find(p: number[], i: number): number {
  while (p[i] !== i) i = p[i] = p[p[i] as number] as number;
  return i;
}

/** Strany čar kolem políčka [i, j]. */
function sideTerms(segs: readonly Seg[], xs: readonly number[], ys: readonly number[], i: number, j: number) {
  const [u0, u1, v0, v1] = [xs[i] as number, xs[i + 1] as number, ys[j] as number, ys[j + 1] as number];
  const vm = (v0 + v1) / 2;
  const um = (u0 + u1) / 2;
  return segs.flatMap((s) => {
    if (covers(s, 'v', u0, vm)) return [`${s.id}+`];
    if (covers(s, 'v', u1, vm)) return [`${s.id}-`];
    if (covers(s, 'h', v0, um)) return [`${s.id}+`];
    if (covers(s, 'h', v1, um)) return [`${s.id}-`];
    return [];
  });
}

/** Buňky úseku z úseček čar a hranic zón. */
export function computeCells(segs: readonly Seg[], ext: RunExtent): CellGrid {
  const xs = stops([0, ext.length, ...segs.filter((s) => s.dir === 'v').map((s) => s.pos)]);
  const ys = stops([ext.vb, ext.vt, ...segs.filter((s) => s.dir === 'h').map((s) => s.pos)]);
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const idx = (i: number, j: number) => j * nx + i;
  const parent = Array.from({ length: Math.max(0, nx * ny) }, (_, k) => k);
  const join = (a: number, b: number) => {
    parent[find(parent, a)] = find(parent, b);
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const vm = ((ys[j] as number) + (ys[j + 1] as number)) / 2;
      const um = ((xs[i] as number) + (xs[i + 1] as number)) / 2;
      if (i + 1 < nx && !segs.some((s) => covers(s, 'v', xs[i + 1] as number, vm)))
        join(idx(i, j), idx(i + 1, j));
      if (j + 1 < ny && !segs.some((s) => covers(s, 'h', ys[j + 1] as number, um)))
        join(idx(i, j), idx(i, j + 1));
    }
  const byId = new Map(segs.map((s) => [s.id, s]));
  const groups = new Map<number, { i: number; j: number }[]>();
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const root = find(parent, idx(i, j));
      groups.set(root, [...(groups.get(root) ?? []), { i, j }]);
    }
  const at = Array.from({ length: nx }, () => Array.from({ length: ny }, () => -1));
  const cells = [...groups.values()].map((list, n): Cell => {
    const rects = list.map(({ i, j }) => {
      (at[i] as number[])[j] = n;
      return { u0: xs[i] as number, u1: xs[i + 1] as number, v0: ys[j] as number, v1: ys[j + 1] as number };
    });
    const cand = new Set(list.flatMap(({ i, j }) => sideTerms(segs, xs, ys, i, j)));
    const terms = [...cand].filter((t) => rects.every((r) => satisfies(r, t, byId))).sort();
    const first = rects[0] as CellRect;
    const vm = (first.v0 + first.v1) / 2;
    const band = ext.bands.find((b) => vm >= b.v0 - EPS && vm <= b.v1 + EPS);
    const area = rects.reduce((s, r) => s + (r.u1 - r.u0) * (r.v1 - r.v0), 0);
    return { key: terms.join(' '), rects, zone: band?.index ?? 0, area };
  });
  return { xs, ys, cells, at };
}

/** Index buňky, do které padne bod (u, v), nebo −1. */
export function cellAt(g: CellGrid, u: number, v: number): number {
  const i = g.xs.findIndex(
    (x, k) => k + 1 < g.xs.length && u >= x - EPS && u <= (g.xs[k + 1] as number) + EPS,
  );
  const j = g.ys.findIndex(
    (y, k) => k + 1 < g.ys.length && v >= y - EPS && v <= (g.ys[k + 1] as number) + EPS,
  );
  return i < 0 || j < 0 ? -1 : (g.at[i]?.[j] ?? -1);
}
