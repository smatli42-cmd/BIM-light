// Buňky plochy (návrh dělení ploch 3.4): nejmenší kusy úseku, které ohraničí dělicí čáry a hranice zón.
// Políčka (`tiles.ts` – mřížka, šikmé čáry je rozříznou) se spojí, když mezi nimi neleží čára (jeden
// mechanismus pro konce na okraji, na zóně i na jiné čáře). Podpis buňky = strany čar, které ji ohraničují
// (`d1+` vpravo / nad čarou d1, `z0-` pod hranicí zóny 0); nezávisí na souřadnicích, takže prodloužení stěny
// ani posun okna díl nezmění (základ 14).
import { lineThrough, sideOf } from './line.ts';
import { EPS, type RunExtent, type Seg } from './segments.ts';
import {
  computeTiles,
  tileArea,
  tileAt,
  tileCentre,
  type CellRect,
  type TileLink,
  type TileSet,
} from './tiles.ts';

export type { CellRect, TileLink } from './tiles.ts';
export { tileArea, tileCentre, tileRing } from './tiles.ts';

export interface Cell {
  /** Podpis (strany čar seřazené, oddělené mezerou); prázdný = celý úsek bez čar. */
  readonly key: string;
  /** Políčka buňky. */
  readonly rects: readonly CellRect[];
  /** Index zóny (pásu), ve které buňka leží. */
  readonly zone: number;
  /** Plocha políček (mm², bez odečtu otvorů). */
  readonly area: number;
}

export interface CellGrid extends TileSet {
  readonly cells: readonly Cell[];
  /** Buňka políčka (index jako `tiles`). */
  readonly cellOf: readonly number[];
}

/** Je bod `c` na straně `plus` úsečky `s`? Šikmá: polorovina přímky; svislá / vodorovná i podél úsečky. */
function sideOk(r: CellRect, s: Seg, plus: boolean): boolean {
  if (s.dir === 'free') {
    const l = lineThrough(s.p, s.q);
    const side = l ? sideOf(l, tileCentre(r)) : 0;
    return plus ? side > 0 : side < 0;
  }
  if (s.dir === 'v') {
    const mid = (r.v0 + r.v1) / 2;
    if (mid < s.a - EPS || mid > s.b + EPS) return false;
    return plus ? r.u0 >= s.pos - EPS : r.u1 <= s.pos + EPS;
  }
  const mid = (r.u0 + r.u1) / 2;
  if (mid < s.a - EPS || mid > s.b + EPS) return false;
  return plus ? r.v0 >= s.pos - EPS : r.v1 <= s.pos + EPS;
}

/** Splňuje políčko stranu `term` (čára chybí = splněno, odkaz na neexistující čáru nic neomezí)? */
export function satisfies(r: CellRect, term: string, segs: ReadonlyMap<string, Seg>): boolean {
  const s = segs.get(term.slice(0, -1));
  return s ? sideOk(r, s, term.endsWith('+')) : true;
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

/** Strana úsečky `s`, na které leží políčko (podle těžiště). */
function termOf(r: CellRect, s: Seg): string {
  const c = tileCentre(r);
  if (s.dir === 'v') return `${s.id}${c.x > s.pos ? '+' : '-'}`;
  if (s.dir === 'h') return `${s.id}${c.y > s.pos ? '+' : '-'}`;
  const l = lineThrough(s.p, s.q);
  return `${s.id}${l && sideOf(l, c) > 0 ? '+' : '-'}`;
}

/** Buňky úseku z úseček čar a hranic zón. */
export function computeCells(segs: readonly Seg[], ext: RunExtent): CellGrid {
  const t = computeTiles(segs, ext);
  const parent = t.tiles.map((_, k) => k);
  for (const l of t.links) if (l.seg === null) parent[find(parent, l.a)] = find(parent, l.b);
  const byId = new Map(segs.map((s) => [s.id, s]));
  const groups = new Map<number, number[]>();
  t.tiles.forEach((_, k) => {
    const root = find(parent, k);
    groups.set(root, [...(groups.get(root) ?? []), k]);
  });
  const near = new Map<number, Set<string>>();
  const note = (k: number, l: TileLink) => {
    const s = l.seg ? byId.get(l.seg) : undefined;
    if (!s) return;
    const set = near.get(k) ?? new Set<string>();
    set.add(termOf(t.tiles[k] as CellRect, s));
    near.set(k, set);
  };
  for (const l of t.links) {
    note(l.a, l);
    note(l.b, l);
  }
  const cellOf = t.tiles.map(() => -1);
  const cells = [...groups.values()].map((list, n): Cell => {
    for (const k of list) cellOf[k] = n;
    const rects = list.map((k) => t.tiles[k] as CellRect);
    const cand = new Set(list.flatMap((k) => [...(near.get(k) ?? [])]));
    const terms = [...cand].filter((x) => rects.every((r) => satisfies(r, x, byId))).sort();
    const vm = tileCentre(rects[0] as CellRect).y;
    const band = ext.bands.find((b) => vm >= b.v0 - EPS && vm <= b.v1 + EPS);
    const area = rects.reduce((s, r) => s + tileArea(r), 0);
    return { key: terms.join(' '), rects, zone: band?.index ?? 0, area };
  });
  return { ...t, cells, cellOf };
}

/** Index buňky, do které padne bod (u, v), nebo −1. */
export function cellAt(g: CellGrid, u: number, v: number): number {
  const k = tileAt(g, u, v);
  return k < 0 ? -1 : (g.cellOf[k] ?? -1);
}
