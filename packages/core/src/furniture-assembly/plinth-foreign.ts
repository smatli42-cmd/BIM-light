// Roh soklu dvou sestav (navrh-nozky S7): řada soklu jiné sestavy téhož podlaží, která se s řadou potká ve
// vnitřním rohu, se přidá do obvodu – pokos pak vyjde stejně jako mezi řadami jedné sestavy. Ručně odsazený
// konec (odsazení ≠ 0) se do rohu netáhne.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cornerGap, intoCorner, toFront, type RowEnd } from './row-links.ts';
import type { OutlineRow } from './row-outline.ts';
import { opposite, quarterTurn, type Rect, type Side } from './row-sides.ts';
import { endSide, joinRects, rectIn, type AssemblyRow, type AssemblyRows } from './rows.ts';
import { paramsOf, plinthOverhang } from './shared-params.ts';
import { partRows } from './shared-range.ts';
import type { SharedBinding } from './types.ts';

/** Zapuštění líce soklu za líc čel řady. */
export const frontInset = (s: SharedBinding, r: AssemblyRow): number =>
  r.box.yc + plinthOverhang(s, r.box) - r.box.y0;

export interface ForeignInput {
  readonly m: Model;
  readonly storeyId: Id;
  readonly s: SharedBinding;
  readonly rs: AssemblyRows;
}

/** Cizí řada v rohu: obdélník, natočení, zapuštění a tloušťka soklu druhé sestavy. */
export interface Foreign {
  readonly row: OutlineRow;
  readonly inset: number;
  readonly thickness: number;
}

/** Sokly jiných sestav téhož podlaží, které se s řadami potkají ve vnitřním rohu (S7); řady se dotáhnou. */
export function foreignRows(c: ForeignInput, rects: Rect[], corners: Set<string>): Foreign[] {
  const { m, rs, s } = c;
  const out: Foreign[] = [];
  const offsetAt = (b: SharedBinding, x: AssemblyRows, i: number, end: RowEnd) =>
    end === 'left' ? i === x.start && b.startOffset : i === x.end && b.endOffset;
  for (const { shared: o } of Object.values(m.cabinets)) {
    if (o?.kind !== 'plinth' || o.assemblyId === s.assemblyId) continue;
    const a = m.furnitureAssemblies?.[o.assemblyId];
    const other = a?.storeyId === c.storeyId ? partRows(m, a, o) : null;
    const base = other && quarterTurn(rs.frame, other.frame);
    if (!other || base === null) continue;
    other.rows.forEach((q, j) => {
      const turn = ((q.turn + base) % 4) as Side;
      const rect = q.cabs.map((x) => rectIn(m, rs.frame, x)).reduce(joinRects);
      rs.rows.forEach((r, i) => {
        for (const end of ['left', 'right'] as const) {
          const back: RowEnd = end === 'left' ? 'right' : 'left';
          if (r.corner[end] || q.corner[back]) continue;
          if (offsetAt(s, rs, i, end) || offsetAt(o, other, j, back)) continue;
          const p = { turn: r.turn, rect: rects[i] as Rect };
          const d = endSide(r, end);
          if (cornerGap(p, { turn, rect }, d) === null) continue;
          // Roh musí platit z obou stran, jinak by zkosila jen jedna z lišt.
          if (cornerGap({ turn, rect }, p, opposite(r.turn)) === null) continue;
          corners.add(`${i}${end}`);
          rects[i] = intoCorner(p, { turn, rect }, d);
          const row = { turn, rect: toFront(p, { turn, rect }) };
          out.push({ row, inset: frontInset(o, q), thickness: paramsOf(o).thickness });
        }
      });
    });
  }
  return out;
}
