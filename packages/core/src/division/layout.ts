// Rozvržení dělení na úseku plochy: úsečky, buňky a kterému dílu která buňka patří (pozdější díl má
// přednost – jako dřívější plochy přes zóny, kde pozdější leží nahoře). Jeden výpočet pro plochy povrchů,
// kresbu, výběr, příkazy i dotaz (návrh dělení ploch 3.4).
import { cellMatches, computeCells, tileArea, type Cell, type CellGrid, type CellRect } from './cells.ts';
import { runSegs, type RunExtent, type Seg } from './segments.ts';
import type { DivisionPart, SurfaceDivision } from './types.ts';

export interface RunLayout {
  readonly run: number;
  readonly ext: RunExtent;
  readonly segs: readonly Seg[];
  readonly grid: CellGrid;
  /** Vlastník buňky (index jako `grid.cells`): id dílu, nebo null = typ zóny. */
  readonly owner: readonly (string | null)[];
}

export const partRun = (x: { run?: number }): number => x.run ?? 0;

/** Rozvržení úseku `run` dělení `div`. */
export function runLayout(div: SurfaceDivision, run: number, ext: RunExtent): RunLayout {
  const segs = runSegs(
    div.dividers.filter((d) => partRun(d) === run),
    ext,
  );
  const grid = computeCells(segs, ext);
  const byId = new Map(segs.map((s) => [s.id, s]));
  const parts = div.parts.filter((p) => partRun(p) === run);
  const owner = grid.cells.map((c) => ownerOf(c, parts, byId));
  return { run, ext, segs, grid, owner };
}

/**
 * Díl buňky: nejdřív díl s přesným podpisem buňky, jinak pozdější, jehož podpisu buňka vyhoví (po změně rozměrů).
 * U šikmých čar bývá podpis jedné buňky širší než podpis sousední („d1-“ a „d1- d2-“) a zabral by i ji.
 */
function ownerOf(c: Cell, parts: readonly DivisionPart[], segs: ReadonlyMap<string, Seg>): string | null {
  const exact = parts.filter((p) => p.cells.includes(c.key)).at(-1);
  if (exact) return exact.id;
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k] as DivisionPart;
    if (p.cells.some((sig) => cellMatches(c, sig, segs))) return p.id;
  }
  return null;
}

/** Políčka dílu `id` (prázdné = díl na úseku nemá buňku). */
export const partRects = (l: RunLayout, id: string): CellRect[] =>
  l.grid.cells.flatMap((c, k) => (l.owner[k] === id ? c.rects : []));

/** Políčka všech dílů kromě `id` a buněk zón (doplněk dílu v úseku). */
export const otherRects = (l: RunLayout, id: string | null): CellRect[] =>
  l.grid.cells.flatMap((c, k) => (l.owner[k] !== id ? c.rects : []));

/** Políčka, která patří nějakému dílu. */
export const ownedRects = (l: RunLayout): CellRect[] =>
  l.grid.cells.flatMap((c, k) => (l.owner[k] !== null ? c.rects : []));

/** Id dílů, které na úseku mají buňku (v pořadí dělení). */
export function partsOn(div: SurfaceDivision, l: RunLayout): DivisionPart[] {
  const has = new Set(l.owner.filter((o): o is string => o !== null));
  return div.parts.filter((p) => partRun(p) === l.run && has.has(p.id));
}

/** Vyplní políčka celou obálku (obdélník), nebo je to mnohoúhelník (L, U)? */
export function isRect(rs: readonly CellRect[]): boolean {
  const b = rectsBox(rs);
  if (!b) return true;
  const sum = rs.reduce((a, r) => a + tileArea(r), 0);
  return Math.abs(sum - (b.u1 - b.u0) * (b.v1 - b.v0)) <= 1;
}

/** Obálka políček. */
export function rectsBox(rs: readonly CellRect[]): CellRect | null {
  if (!rs.length) return null;
  return {
    u0: Math.min(...rs.map((r) => r.u0)),
    u1: Math.max(...rs.map((r) => r.u1)),
    v0: Math.min(...rs.map((r) => r.v0)),
    v1: Math.max(...rs.map((r) => r.v1)),
  };
}
