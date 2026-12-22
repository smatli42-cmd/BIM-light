// Konce společného dílu v soustavě sestavy (A5d, navrh-nozky etapa 2): začátek je levý konec první řady,
// konec pravý konec poslední. U linky do L nebo U leží konec na kolmém rameni – pohybuje se pak po ose y.
import { boardBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { offsetRects } from './plinth-layout.ts';
import { across, quarterTurn, reach, type Rect, type Side } from './row-sides.ts';
import { endSide, joinRects, rectIn, type AssemblyRow, type AssemblyRows } from './rows.ts';
import { assemblyAxis, partRows } from './shared-range.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

export type SharedEnd = 'start' | 'end';

/** Díl, který má délku po ose (krycí bok vlevo / vpravo ji nemá). */
export const lengthwise = (s: SharedBinding): boolean => s.face !== 'left' && s.face !== 'right';

export interface SharedPlace {
  readonly c: Cabinet;
  readonly s: SharedBinding;
  readonly a: FurnitureAssembly;
  readonly axis: CabinetFrame;
}

/** Díl s délkou, jehož řady leží v osách sestavy (jen takový jde táhnout). */
export function partOf(m: Model, id: Id): SharedPlace | null {
  const c = m.cabinets?.[id];
  const s = c?.shared;
  const a = s && m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  return c && s && a && axis && lengthwise(s) ? { c, s, a, axis } : null;
}

export interface EndFrame {
  readonly row: AssemblyRow;
  readonly side: Side;
  /** Osa, po které se konec pohybuje, a směr ven (+1 / −1). */
  readonly dir: 'x' | 'y';
  readonly out: 1 | -1;
  /** Kraj řady bez odsazení a poloha druhého konce téže řady. */
  readonly base: number;
  readonly other: number;
  readonly rows: AssemblyRows;
}

const at = (r: Rect, d: Side) => (d === 1 || d === 2 ? reach(r, d) : -reach(r, d));

/** Konec `end` dílu s vazbou `s`; díl bez kusů nebo mimo osy sestavy = null. */
export function endFrame(m: Model, p: SharedPlace, end: SharedEnd, s = p.s): EndFrame | null {
  const rows = partRows(m, p.a, s);
  if (!rows || quarterTurn(p.axis, rows.frame) !== 0) return null;
  const i = end === 'start' ? rows.start : rows.end;
  const row = rows.rows[i];
  if (!row) return null;
  const side = endSide(row, end === 'start' ? 'left' : 'right');
  const far = end === 'start' ? 'right' : 'left';
  // Druhý konec v rohu: řada se měří po své kusy, ne až k zádům kolmé řady.
  const whole = row.corner[far]
    ? row.cabs.map((c) => rectIn(m, rows.frame, c)).reduce(joinRects)
    : (offsetRects(s, rows)[i] as Rect);
  return {
    row,
    side,
    dir: side % 2 ? 'x' : 'y',
    out: side === 1 || side === 2 ? 1 : -1,
    base: at(row.rect, side),
    other: at(whole, endSide(row, far)),
    rows,
  };
}

/** Dílce dílu v soustavě sestavy (osy rovnoběžné). */
export function axisRects(m: Model, axis: CabinetFrame, c: Cabinet): Rect[] {
  const f = cabinetFrame(m, c);
  return c.boards.map(boardBox).map((k) => {
    const [p, q] = [toLocal(axis, toPlan(f, k.x, k.y)), toLocal(axis, toPlan(f, k.x + k.dx, k.y + k.dy))];
    return {
      x0: Math.min(p.x, q.x),
      x1: Math.max(p.x, q.x),
      y0: Math.min(p.y, q.y),
      y1: Math.max(p.y, q.y),
    };
  });
}

/** Jak daleko od konce řady smí deska končit, aby na ní úchop ležel (lišta je za volným koncem zapuštěná). */
const NEAR_END = 200;

/** Poloha úchopu napříč: střed nejdelší desky, která u konce končí (u soklu čelní), jinak střed řady. */
export function endAcross(m: Model, p: SharedPlace, e: EndFrame, u: number): number {
  let best: readonly [number, number] | null = null;
  let len = 0;
  for (const r of axisRects(m, p.axis, p.c)) {
    const [a, b] = across(r, e.side);
    const [lo, hi] = e.dir === 'x' ? [r.x0, r.x1] : [r.y0, r.y1];
    if (hi - lo <= len || Math.abs((e.out > 0 ? hi : lo) - u) > NEAR_END) continue;
    [best, len] = [[a, b], hi - lo];
  }
  const [a, b] = best ?? across(e.row.rect, e.side);
  return (a + b) / 2;
}
