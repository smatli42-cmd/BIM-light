// Strany obdélníku v soustavě společného dílu (navrh-nozky, etapa 2): 0 = dopředu (−y), 1 = vpravo (+x),
// 2 = dozadu (+y), 3 = vlevo (−x). Řada otočená o k čtvrtin má čelo na straně k, pravý bok na k + 1, záda na
// k + 2 a levý bok na k + 3 – všechny výpočty řad se tak píšou jednou pro všechna natočení.
import type { CabinetFrame } from '../cabinet/frame.ts';

export type Side = 0 | 1 | 2 | 3;
export type RowSide = 'front' | 'right' | 'back' | 'left';

export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

const ORDER: readonly RowSide[] = ['front', 'right', 'back', 'left'];

export const turnBy = (s: Side, n: number): Side => ((((s + n) % 4) + 4) % 4) as Side;
export const opposite = (s: Side): Side => turnBy(s, 2);
/** Strana řady natočené o `turn` v soustavě dílu a zpět. */
export const sideOf = (turn: Side, side: RowSide): Side => turnBy(turn, ORDER.indexOf(side));
export const rowSideOf = (turn: Side, s: Side): RowSide => ORDER[turnBy(s, -turn)] as RowSide;

/** Jak daleko obdélník sahá ve směru strany (větší = dál ven). */
export function reach(r: Rect, s: Side): number {
  if (s === 0) return -r.y0;
  if (s === 1) return r.x1;
  return s === 2 ? r.y1 : -r.x0;
}

export function withReach(r: Rect, s: Side, v: number): Rect {
  if (s === 0) return { ...r, y0: -v };
  if (s === 1) return { ...r, x1: v };
  return s === 2 ? { ...r, y1: v } : { ...r, x0: -v };
}

/** Rozsah obdélníku napříč směru strany (po délce hrany). */
export const across = (r: Rect, s: Side): readonly [number, number] =>
  s % 2 === 0 ? [r.x0, r.x1] : [r.y0, r.y1];

/** Nejmenší odchylka natočení, která už není násobek 90° (sinus úhlu). */
const SKEW = 1e-3;

/** Natočení soustavy `f` proti `base` ve čtvrtinách kruhu; jiný úhel = null. */
export function quarterTurn(base: CabinetFrame, f: CabinetFrame): Side | null {
  const cos = f.ex.x * base.ex.x + f.ex.y * base.ex.y;
  const sin = f.ex.y * base.ex.x - f.ex.x * base.ex.y;
  if (Math.abs(sin) < SKEW) return cos > 0 ? 0 : 2;
  if (Math.abs(cos) < SKEW) return sin > 0 ? 1 : 3;
  return null;
}
