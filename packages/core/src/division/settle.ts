// Uložení výsledku úpravy dělení (návrh dělení ploch 3.4): vlastníci buněk se zapíšou jako přesné podpisy
// buněk, čáry, které už nic nedělí (stejný díl nebo stejná zóna po obou stranách), se smažou a konce čar,
// které na ně odkazovaly, se navážou na nejbližší čáru za nimi. Jedno místo pro všechny příkazy dělení.
import { cellAt, tileCentre, type CellGrid } from './cells.ts';
import { partRun, runLayout, type RunLayout } from './layout.ts';
import { paramOf, type Line } from './line.ts';
import { endRef, EPS, hitParam, segLine, type RunExtent, type Seg } from './segments.ts';
import type { Divider, DivisionPart, SurfaceDivision } from './types.ts';

/** Vlastníci buněk rozvržení (index jako `grid.cells`); výchozí = podle podpisů dílů. */
export type Assign = (l: RunLayout) => readonly (string | null)[];

const ownerKey = (l: RunLayout, owners: readonly (string | null)[], k: number) =>
  owners[k] ?? `zone:${l.grid.cells[k]?.zone ?? 0}`;

/** Čáry úseku, které po celé délce nic nedělí (po obou stranách stejný díl nebo zóna). */
function useless(
  l: RunLayout,
  owners: readonly (string | null)[],
  dividers: readonly Divider[],
): Set<string> {
  const g = l.grid;
  const splits = new Set<string>();
  for (const k of g.links) {
    if (k.seg === null) continue;
    const a = g.cellOf[k.a] ?? -1;
    const b = g.cellOf[k.b] ?? -1;
    if (a !== b && ownerKey(l, owners, a) !== ownerKey(l, owners, b)) splits.add(k.seg);
  }
  return new Set(dividers.filter((d) => !splits.has(d.id)).map((d) => d.id));
}

/** Odkaz na nejbližší úsečku (čáru nebo hranici zóny) na přímce `line` za parametrem `from` ve směru `step`. */
export function endBeyond(segs: readonly Seg[], line: Line, from: number, step: 1 | -1): string {
  const hits = segs
    .map((s) => ({ s, t: hitParam(line, s) }))
    .filter((x): x is { s: Seg; t: number } => x.t !== null && (x.t - from) * step >= -EPS)
    .sort((a, b) => (a.t - b.t) * step);
  const s = hits[0]?.s;
  return s ? endRef(s) : 'edge';
}

/** Čáry bez `drop`; konce, které na ně odkazovaly, se navážou na další čáru za nimi (úsečky `segs`). */
export function withoutDividers(
  dividers: readonly Divider[],
  drop: ReadonlySet<string>,
  segsOf: (run: number) => readonly Seg[],
): Divider[] {
  return dividers
    .filter((d) => !drop.has(d.id))
    .map((d) => {
      if (!d.ends.some((e) => drop.has(e))) return d;
      const segs = segsOf(partRun(d));
      const rest = segs.filter((s) => !drop.has(s.id) && s.id !== d.id);
      const me = segs.find((s) => s.id === d.id);
      if (!me) return { ...d, ends: d.ends.map((e) => (drop.has(e) ? 'edge' : e)) as [string, string] };
      const line = segLine(me);
      const [a, b] = [paramOf(line, me.p), paramOf(line, me.q)];
      const lo = drop.has(d.ends[0]) ? endBeyond(rest, line, a + EPS, -1) : d.ends[0];
      const hi = drop.has(d.ends[1]) ? endBeyond(rest, line, b - EPS, 1) : d.ends[1];
      return { ...d, ends: [lo, hi] as const };
    });
}

/** Vlastník bodu (u, v) podle starého rozvržení. */
const ownerAt = (g: CellGrid, owners: readonly (string | null)[], u: number, v: number) => {
  const k = cellAt(g, u, v);
  return k < 0 ? null : (owners[k] ?? null);
};

/**
 * Zapíše dělení: vlastníci buněk (výchozí podle podpisů, nebo `assign`) → přesné podpisy; smaže čáry,
 * které nic nedělí, a díly bez buňky. `exts` = rozměry úseků (index = úsek). Vrací i smazané díly.
 */
export function settle(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  assign?: Assign,
): { division: SurfaceDivision; removed: string[] } {
  const before = exts.map((ext, run) => {
    const l = runLayout(div, run, ext);
    return { l, owners: assign ? assign(l) : l.owner };
  });
  const drop = new Set(
    before.flatMap(({ l, owners }) => [
      ...useless(
        l,
        owners,
        div.dividers.filter((d) => partRun(d) === l.run),
      ),
    ]),
  );
  const dividers = withoutDividers(div.dividers, drop, (run) => before[run]?.l.segs ?? []);
  const cells = new Map<string, string[]>();
  exts.forEach((ext, run) => {
    const old = before[run];
    if (!old) return;
    const l = runLayout({ dividers, parts: [] }, run, ext);
    l.grid.cells.forEach((c) => {
      const r = c.rects[0];
      if (!r) return;
      const m = tileCentre(r);
      const o = ownerAt(old.l.grid, old.owners, m.x, m.y);
      if (o) cells.set(o, [...(cells.get(o) ?? []), c.key]);
    });
  });
  const keep = (p: DivisionPart) => partRun(p) >= exts.length || cells.has(p.id);
  const parts = div.parts
    .filter(keep)
    .map((p) => (cells.has(p.id) ? { ...p, cells: cells.get(p.id) ?? [] } : p));
  const removed = div.parts.filter((p) => !keep(p)).map((p) => p.id);
  return { division: { dividers, parts }, removed };
}
