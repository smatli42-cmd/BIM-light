// Dílce společných dílů z kusů obvodu (edge-runs.ts) a obdélníků řad. Svislá deska je „front“ (podél osy x)
// nebo „side“ (podél osy y); líc hledí ven z řady, pokos nese druh rohu (vnitřní / vnější).
import type { BoardMiter } from '../cabinet/miter.ts';
import type { Board, BoardRole } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Run } from './edge-runs.ts';
import type { Rect } from './row-sides.ts';

export type GenBoard = Omit<Board, 'id'>;

export interface Span {
  readonly role: BoardRole;
  readonly name: string;
  readonly gen: string;
  readonly materialId?: Id | null;
}

export const span = (role: BoardRole, name: string, gen: string): Span => ({
  role,
  name,
  gen: `shared:${gen}`,
});

/** Klíč dílce další řady (první řada má klíč bez čísla – stejný jako rovná sestava). */
export const rowKey = (key: string, row: number): string => (row ? `${key}:${row + 1}` : key);

export const flatBoard = (d: Span, r: Rect, z: number, t: number): GenBoard => ({
  ...d,
  orientation: 'flat',
  x: r.x0,
  y: r.y0,
  z,
  length: r.x1 - r.x0,
  width: r.y1 - r.y0,
  thickness: t,
});

type Straight = Pick<Run, 'out' | 'face' | 'from' | 'to' | 'thickness'> & { readonly miter?: Run['miter'] };

/** Svislá deska kusu obvodu od z0 do z1. */
export function runBoard(d: Span, r: Straight, z0: number, z1: number): GenBoard {
  const high = r.out === 1 || r.out === 2;
  const at = high ? r.face - r.thickness : r.face;
  const along = r.out % 2 === 0;
  const { start, end } = r.miter ?? {};
  const miter: BoardMiter = { ...(start && { start }), ...(end && { end }), ...(high && { faceHigh: true }) };
  return {
    ...d,
    orientation: along ? 'front' : 'side',
    x: along ? r.from : at,
    y: along ? at : r.from,
    z: z0,
    length: r.to - r.from,
    width: z1 - z0,
    thickness: r.thickness,
    ...((start || end) && { miter }),
  };
}
