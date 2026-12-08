// Uložení výsledku úpravy dělení (návrh dělení ploch 3.4): vlastníci buněk se zapíšou jako přesné podpisy
// buněk, čáry, které už nic nedělí (stejný díl nebo stejná zóna po obou stranách), se smažou a konce čar,
// které na ně odkazovaly, se navážou na nejbližší čáru za nimi. Jedno místo pro všechny příkazy dělení.
import { cellAt, type CellGrid } from './cells.ts';
import { partRun, runLayout, type RunLayout } from './layout.ts';
import { EPS, type RunExtent, type Seg } from './segments.ts';
import type { Divider, DivisionPart, SurfaceDivision } from './types.ts';

/** Vlastníci buněk rozvržení (index jako `grid.cells`); výchozí = podle podpisů dílů. */
export type Assign = (l: RunLayout) => readonly (string | null)[];

const ownerKey = (l: RunLayout, owners: readonly (string | null)[], k: number) =>
  owners[k] ?? `zone:${l.grid.cells[k]?.zone ?? 0}`;

/** Čáry úseku, které po celé délce nic nedělí. */
function useless(
  l: RunLayout,
  owners: readonly (string | null)[],
  dividers: readonly Divider[],
): Set<string> {
  const g = l.grid;
  const out = new Set<string>();
  for (const d of dividers) {
    const s = l.segs.find((x) => x.id === d.id);
    if (!s) continue;
    let splits = false;
    for (let j = 0; j + 1 < g.ys.length && !splits; j++)
      for (let i = 0; i + 1 < g.xs.length && !splits; i++) {
        const [u, v] = [g.xs[i] as number, g.ys[j] as number];
        const [um, vm] = [(u + (g.xs[i + 1] as number)) / 2, (v + (g.ys[j + 1] as number)) / 2];
        const nb =
          s.dir === 'v' && Math.abs(u - s.pos) <= EPS && vm > s.a && vm < s.b && i > 0
            ? [i - 1, j]
            : s.dir === 'h' && Math.abs(v - s.pos) <= EPS && um > s.a && um < s.b && j > 0
              ? [i, j - 1]
              : null;
        if (!nb) continue;
        const a = g.at[i]?.[j] ?? -1;
        const b = g.at[nb[0] as number]?.[nb[1] as number] ?? -1;
        if (a !== b && ownerKey(l, owners, a) !== ownerKey(l, owners, b)) splits = true;
      }
    if (!splits) out.add(d.id);
  }
  return out;
}

/** Odkaz na nejbližší kolmou čáru (nebo hranici zóny) za bodem `from` ve směru `step` na poloze `pos`. */
export function endBeyond(
  segs: readonly Seg[],
  dir: 'v' | 'h',
  pos: number,
  from: number,
  step: 1 | -1,
): string {
  const hits = segs
    .filter((s) => s.dir !== dir && pos >= s.a - EPS && pos <= s.b + EPS && (s.pos - from) * step >= -EPS)
    .sort((a, b) => (a.pos - b.pos) * step);
  const s = hits[0];
  if (!s) return 'edge';
  return s.id.startsWith('z') ? `zone:${s.id.slice(1)}` : s.id;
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
      const rest = segs.filter((s) => !drop.has(s.id));
      const me = segs.find((s) => s.id === d.id);
      if (!me) return { ...d, ends: d.ends.map((e) => (drop.has(e) ? 'edge' : e)) as [string, string] };
      const lo = drop.has(d.ends[0]) ? endBeyond(rest, d.dir, me.pos, me.a, -1) : d.ends[0];
      const hi = drop.has(d.ends[1]) ? endBeyond(rest, d.dir, me.pos, me.b, 1) : d.ends[1];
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
      const o = ownerAt(old.l.grid, old.owners, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2);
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
