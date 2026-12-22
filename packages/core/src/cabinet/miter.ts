// Svislá deska s koncem na pokos 45° (navrh-nozky S7, S8): sokl a svislé společné desky, které se sejdou
// v rohu. Délka dílce je vždy delší strana; ve vnitřním rohu (kout linky) je kratší líc, ve vnějším rohu
// (volný konec, ostrůvek) zadní strana.
import type { Vec2 } from '../geometry/index.ts';
import { boardBox, toPlan, type CabinetFrame } from './frame.ts';
import type { Board } from './types.ts';

export type MiterKind = 'inner' | 'outer';

export interface BoardMiter {
  /** Konec s menší a s větší souřadnicí. */
  readonly start?: MiterKind;
  readonly end?: MiterKind;
  /** Líc je na straně s větší souřadnicí (hledí dozadu nebo doprava); chybí = na menší. */
  readonly faceHigh?: boolean;
}

/** Obrys desky s pokosy v půdorysu (proti směru hodin). */
export function miterRing(f: CabinetFrame, b: Board): Vec2[] {
  const k = boardBox(b);
  const side = b.orientation === 'side';
  const [a0, a1, t0, t1] = side ? [k.y, k.y + k.dy, k.x, k.x + k.dx] : [k.x, k.x + k.dx, k.y, k.y + k.dy];
  const t = t1 - t0;
  // O kolik je konec kratší na straně menší / větší souřadnice tloušťky.
  const trim = (kind: MiterKind | undefined, high: boolean) =>
    kind && (kind === 'inner') === (high === !!b.miter?.faceHigh) ? t : 0;
  const { start, end } = b.miter ?? {};
  const pts = [
    [a0 + trim(start, false), t0],
    [a1 - trim(end, false), t0],
    [a1 - trim(end, true), t1],
    [a0 + trim(start, true), t1],
  ] as const;
  const ring = pts.map(([a, u]) => (side ? toPlan(f, u, a) : toPlan(f, a, u)));
  return side ? ring.reverse() : ring;
}

const KIND_TEXT: Readonly<Record<MiterKind, string>> = { inner: 'vnitřní roh', outer: 'vnější roh' };

/** „pokos 45° vlevo (vnější roh)“ při pohledu na líc; prázdné = kolmé konce. */
export function miterNote(b: Board): string {
  const { start, end, faceHigh } = b.miter ?? {};
  const startLeft = (b.orientation === 'side') === !!faceHigh;
  const [left, right] = startLeft ? [start, end] : [end, start];
  if (!left && !right) return '';
  if (left && left === right) return `pokos 45° vlevo a vpravo (${KIND_TEXT[left]})`;
  const text = [left && `vlevo (${KIND_TEXT[left]})`, right && `vpravo (${KIND_TEXT[right]})`];
  return `pokos 45° ${text.filter(Boolean).join(' a ')}`;
}
