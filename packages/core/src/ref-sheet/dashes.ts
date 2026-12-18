// Rozsekané přerušované čáry → jedna čárkovaná (navrh-pdf-podklad 4.3 krok 4). Tiskárna někdy vypíše
// čárkovanou čáru jako řadu krátkých úseček. Řada se pozná podle pravidelných mezer a volných konců čárek:
// u řady lamel nebo latí se konce dotýkají jiných čar, u čárkované ne.
import type { PointGrid } from './grid.ts';
import { rowPoint, type Row, type RowPiece } from './collinear.ts';
import type { RefStyle } from './types.ts';
import type { Vec2 } from '../geometry/vec.ts';

/** Nejdelší mezera a čárka, které se ještě berou jako čárkování (mm papíru). */
const MAX_GAP = 5;
const MAX_DASH = 25;
const SPREAD = 0.35;

export interface DashedLine {
  readonly s: RefStyle;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly pieces: number;
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

const similar = (x: number, ref: number, tol: number) => Math.abs(x - ref) <= ref * SPREAD + tol;

/** Index posledního úseku pravidelné řady od úseku i (−1 = řada nevzniká). */
export function runEnd(p: readonly RowPiece[], i: number, tol: number): number {
  const second = p[i + 1];
  const first = p[i];
  if (!first || !second) return -1;
  const g0 = second.t0 - first.t1;
  const len0 = second.t1 - second.t0;
  if (g0 > MAX_GAP || len0 > MAX_DASH || first.t1 - first.t0 > len0 * 1.5 + tol) return -1;
  let j = i + 1;
  while (j + 1 < p.length) {
    const cur = p[j] as RowPiece;
    const next = p[j + 1] as RowPiece;
    if (!similar(next.t0 - cur.t1, g0, tol) || !similar(cur.t1 - cur.t0, len0, tol)) break;
    if (next.t1 - next.t0 > len0 * 1.5 + tol) break;
    j++;
  }
  return j - i < 2 ? -1 : j;
}

/** Najde v řadách rozsekané čárkované čáry; vrací je a řady bez nich. */
export function findDashes(
  rows: readonly Row[],
  ends: PointGrid<number>,
  tol: number,
): { dashed: DashedLine[]; rows: Row[]; pieces: number } {
  const dashed: DashedLine[] = [];
  const left: Row[] = [];
  let used = 0;
  for (const row of rows) {
    if (row.s.dash || row.pieces.length < 3) {
      left.push(row);
      continue;
    }
    const p = row.pieces;
    // Vnitřní konce čárek (mimo začátek a konec řady) se nesmí dotýkat jiné čáry.
    const isFree = (t: number) => ends.near(rowPoint(row, t), tol).length <= 1;
    const innerFree = (i: number, j: number) =>
      p.slice(i, j + 1).every((q, k) => (k === 0 || isFree(q.t0)) && (k === j - i || isFree(q.t1)));
    const keep: RowPiece[] = [];
    let i = 0;
    while (i < p.length) {
      const j = runEnd(p, i, tol);
      if (j < 0 || !innerFree(i, j)) {
        keep.push(p[i] as RowPiece);
        i++;
        continue;
      }
      const run = p.slice(i, j + 1);
      const gaps = run.slice(1).map((q, k) => q.t0 - (run[k] as RowPiece).t1);
      const lens = run.slice(1, -1).map((q) => q.t1 - q.t0);
      const s = { ...row.s, dash: [median(lens), median(gaps)] };
      dashed.push({
        s,
        a: rowPoint(row, (run[0] as RowPiece).t0),
        b: rowPoint(row, (run[run.length - 1] as RowPiece).t1),
        pieces: run.length,
      });
      used += run.length;
      i = j + 1;
    }
    left.push({ ...row, pieces: keep });
  }
  return { dashed, rows: left, pieces: used };
}
