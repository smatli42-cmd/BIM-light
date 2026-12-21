// Dílce společného dílu (A5c, akceptační list 1–6, Rozhodl Code A5c-2) v soustavě sestavy z obálky kusů
// (shared-range.ts). Klíč `gen` začíná „shared:“ – takové dílce se po změně kusů přepočtou, zamčené zůstanou.
import type { Board, BoardRole } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { SharedBox } from './shared-range.ts';
import { PLINTH_FALLBACK, SHARED_DEFAULTS, type SharedBinding, type SharedParams } from './types.ts';

export type GenBoard = Omit<Board, 'id'>;

/** Rozměry dílu s doplněnými výchozími hodnotami druhu. */
export const paramsOf = (
  s: SharedBinding,
): Required<Omit<SharedParams, 'returns' | 'depth'>> & SharedParams => ({
  ...SHARED_DEFAULTS[s.kind],
  ...s.params,
});

interface Span {
  readonly role: BoardRole;
  readonly name: string;
  readonly gen: string;
  readonly materialId?: Id | null;
}

const flat = (d: Span, x0: number, x1: number, y0: number, y1: number, z: number, t: number): GenBoard => ({
  ...d,
  orientation: 'flat',
  x: x0,
  y: y0,
  z,
  length: x1 - x0,
  width: y1 - y0,
  thickness: t,
});

const front = (d: Span, x0: number, x1: number, y: number, z0: number, z1: number, t: number): GenBoard => ({
  ...d,
  orientation: 'front',
  x: x0,
  y,
  z: z0,
  length: x1 - x0,
  width: z1 - z0,
  thickness: t,
});

const side = (d: Span, x: number, y0: number, y1: number, z0: number, z1: number, t: number): GenBoard => ({
  ...d,
  orientation: 'side',
  x,
  y: y0,
  z: z0,
  length: y1 - y0,
  width: z1 - z0,
  thickness: t,
});

const span = (role: BoardRole, name: string, gen: string): Span => ({ role, name, gen: `shared:${gen}` });

/** Kde má sokl vratku: na volném konci (ne u stěny), nebo podle volby. */
export interface PlinthEnds {
  readonly left: boolean;
  readonly right: boolean;
}

/** Deska po straně face (vlastní dílec a krycí deska, bok, záda, lišta). */
function faceBoards(s: SharedBinding, b: SharedBox, name: string, role: BoardRole): GenBoard[] {
  const p = paramsOf(s);
  const [xs, xe, t] = [b.x0 - s.startOffset, b.x1 + s.endOffset, p.thickness];
  const d = span(role, name, s.face);
  if (s.face === 'top') return [flat(d, xs, xe, b.y0 - p.overhang, b.y1, b.z1, t)];
  if (s.face === 'bottom') return [front(d, xs, xe, b.y0, b.z0 - (p.height || t), b.z0, t)];
  if (s.face === 'front') return [front(d, xs, xe, b.y0 - t, b.z0, b.z1, t)];
  if (s.face === 'back') return [front(d, xs, xe, b.y1, b.z0, b.z1, t)];
  const x = s.face === 'left' ? b.x0 - t : b.x1;
  return [side(d, x, b.y0 - s.startOffset, b.y1 + s.endOffset, b.z0, b.z1, t)];
}

/** Zapuštění čela soklu za líc korpusů: zadané, jinak jako vlastní sokl kusů (zapuštěný 0, předsazený před líc). */
export const plinthOverhang = (s: SharedBinding, b: SharedBox): number => s.params.overhang ?? b.yp - b.yc;

/** Sokl přes kusy (akceptační list 2): deska zapuštěná za líc korpusů, výška podle nožek / soklu kusů. */
function plinthBoards(s: SharedBinding, b: SharedBox, ends: PlinthEnds): GenBoard[] {
  const p = paramsOf(s);
  const h = p.height || (b.gap > 1 ? b.gap : PLINTH_FALLBACK);
  const [xs, xe, t] = [b.x0 - s.startOffset, b.x1 + s.endOffset, p.thickness];
  const y = b.yc + plinthOverhang(s, b);
  // Vratka jde od čela dozadu o zadanou délku, nejvýš k zádům kusů (připomínka A5d).
  const y1 = p.depth ? Math.min(b.y1, y + Math.max(p.depth, 2 * t)) : b.y1;
  const out = [front(span('plinth', 'sokl', 'plinth'), xs, xe, y, 0, h, t)];
  if (ends.left) out.push(side(span('plinth', 'sokl boční levý', 'plinth-l'), xs, y + t, y1, 0, h, t));
  if (ends.right) out.push(side(span('plinth', 'sokl boční pravý', 'plinth-r'), xe - t, y + t, y1, 0, h, t));
  return out;
}

/** Horní líc sedáku: kusy + podklad + pěna (opěrák stojí na sedáku). */
export const seatTop = (b: SharedBox, seat: SharedBinding | null): number => {
  const p = paramsOf(seat ?? { ...EMPTY, kind: 'seat' });
  return b.z1 + p.thickness + p.foam;
};

const EMPTY: SharedBinding = {
  assemblyId: '',
  kind: 'custom',
  face: 'top',
  row: 'lower',
  startOffset: 0,
  endOffset: 0,
  params: {},
};

/** Čalouněný sedák a opěrák (akceptační list 6): podklad + pěna; potah a zaoblení R vypíše výpis. */
function upholstery(s: SharedBinding, b: SharedBox, foamId: Id | null, top: number): GenBoard[] {
  const p = paramsOf(s);
  const [xs, xe, t] = [b.x0 - s.startOffset, b.x1 + s.endOffset, p.thickness];
  const foam = { ...span('panel', '', ''), materialId: foamId };
  if (s.kind === 'seat') {
    const y0 = b.y0 - p.overhang;
    return [
      flat(span('carcass', 'sedák – podklad', 'seat-base'), xs, xe, y0, b.y1, b.z1, t),
      flat({ ...foam, name: 'sedák – pěna', gen: 'shared:seat-foam' }, xs, xe, y0, b.y1, b.z1 + t, p.foam),
    ];
  }
  return [
    front(span('carcass', 'opěrák – podklad', 'back-base'), xs, xe, b.y1 - t, top, top + p.height, t),
    front(
      { ...foam, name: 'opěrák – pěna', gen: 'shared:back-foam' },
      xs,
      xe,
      b.y1 - t - p.foam,
      top,
      top + p.height,
      p.foam,
    ),
  ];
}

export interface BoardsInput {
  readonly box: SharedBox;
  readonly ends: PlinthEnds;
  readonly foamId: Id | null;
  /** Vazba sedáku téže sestavy (pro výšku opěráku). */
  readonly seat: SharedBinding | null;
}

/** Dílce společného dílu v soustavě sestavy. */
export function sharedBoards(s: SharedBinding, name: string, i: BoardsInput): GenBoard[] {
  const b = i.box;
  const floor = { ...b, z0: 0 };
  switch (s.kind) {
    case 'plinth':
      return plinthBoards(s, b, i.ends);
    case 'seat':
    case 'backrest':
      return upholstery(s, b, i.foamId, seatTop(b, i.seat));
    case 'sideCover':
    case 'backCover':
      return faceBoards(s, floor, name.toLowerCase(), 'panel');
    default:
      return faceBoards(s, b, name.toLowerCase(), 'panel');
  }
}
