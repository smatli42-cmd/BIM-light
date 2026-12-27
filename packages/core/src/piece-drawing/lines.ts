// Čáry pohledů výkresu kusu z jeho os a obálky (Revit Assembly Views: orientované pohledy a řezy montážního celku).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardSpans, clearMiddle, leadId, axesOf, onAxes, pieceBox, type PieceAxes, type PieceBox } from './axes.ts'; // prettier-ignore
import type { PieceCutLook, PieceDrawing, PieceViewSide } from './types.ts';

/** Přesah čáry za obálku kusu (mm); pohled ukazuje jen kus, okraj je pro kóty. */
export const PIECE_MARGIN = 300;

export interface PieceLine {
  readonly points: readonly [Vec2, Vec2];
  /** Výška roviny pohledu shora a vodorovného řezu. */
  readonly plane?: number;
}

export interface PiecePlace {
  readonly axes: PieceAxes;
  readonly box: PieceBox;
}

/** Osy a obálka výkresu; null = kus nemá žádný tvar. */
export function piecePlace(m: Model, d: PieceDrawing): PiecePlace | null {
  const lead = leadId(m, d);
  const axes = lead ? axesOf(m, lead) : null;
  const box = axes && pieceBox(m, d, axes);
  return axes && box ? { axes, box } : null;
}

/** Poloha řezu v osách výkresu: zadaná od okraje kusu (v jeho mezích), jinak uprostřed mimo desky. */
function cutAt(m: Model, d: PieceDrawing, p: PiecePlace, axis: 'x' | 'y' | 'z', at?: number): number {
  const { box: b, axes } = p;
  const [lo, hi] = axis === 'x' ? [b.x0, b.x1] : axis === 'y' ? [b.y0, b.y1] : [b.z0, b.z1];
  if (at !== undefined) return Math.min(hi - 1, Math.max(lo + 1, lo + at));
  return clearMiddle(lo, hi, boardSpans(m, d, axes, axis));
}

/** Rozsah, ve kterém smí řez dané strany stát (mm od okraje kusu). */
export const cutReach = (b: PieceBox, side: PieceViewSide): number =>
  side === 'sectionPlan' ? b.z1 - b.z0 : side === 'sectionLong' ? b.y1 - b.y0 : b.x1 - b.x0;

/** Směry, při kterých jde čára řezu opačně než ve výchozím směru. */
const TURNED: ReadonlySet<PieceCutLook | undefined> = new Set(['left', 'front']);

/** Čára pohledu; díváme se vždy vlevo od jejího směru, otočený řez má proto čáru obráceně. */
export function pieceLine(
  m: Model,
  d: PieceDrawing,
  p: PiecePlace,
  side: PieceViewSide,
  at?: number,
  look?: PieceCutLook,
): PieceLine {
  const { axes, box: b } = p;
  const M = PIECE_MARGIN;
  const across = (y: number): [Vec2, Vec2] => [onAxes(axes, b.x0 - M, y), onAxes(axes, b.x1 + M, y)];
  const along = (x: number): [Vec2, Vec2] => [onAxes(axes, x, b.y1 + M), onAxes(axes, x, b.y0 - M)];
  const turned = ([q, r]: [Vec2, Vec2]): [Vec2, Vec2] => (TURNED.has(look) ? [r, q] : [q, r]);
  switch (side) {
    case 'top':
      return { points: across(b.y0 - M), plane: b.z1 + M };
    case 'sectionPlan':
      return { points: across(b.y0 - M), plane: cutAt(m, d, p, 'z', at) };
    case 'front':
      return { points: across(b.y0 - M) };
    case 'sectionLong':
      return { points: turned(across(cutAt(m, d, p, 'y', at))) };
    case 'back': {
      const [q, r] = across(b.y1 + M);
      return { points: [r, q] };
    }
    case 'left':
      return { points: along(b.x0 - M) };
    case 'section':
      return { points: turned(along(cutAt(m, d, p, 'x', at))) };
    case 'right': {
      const [q, r] = along(b.x1 + M);
      return { points: [r, q] };
    }
  }
}
