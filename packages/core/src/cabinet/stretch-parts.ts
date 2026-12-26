// Kus z volných dílců (police na konzolích, volná deska na podpěrách) na jiný rozměr: hrany za středem kusu se
// posunou jako Stretch v Revitu / Archicadu, tloušťky desek a hloubky podpěr na své straně zůstanou.
import type { CabinetFitting } from './fittings.ts';
import { alongAxis } from './fitting-side.ts';
import { cabinetBox, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

export interface PieceSize {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly depth?: number | undefined;
}

type Axis = 'x' | 'y' | 'z';
const EXTENT = { x: 'dx', y: 'dy', z: 'dz' } as const;
/** Pole dílce s rozměrem podél osy; chybí = podél osy je tloušťka. */
const FIELD: Record<Board['orientation'], Partial<Record<Axis, 'length' | 'width'>>> = {
  front: { x: 'length', z: 'width' },
  side: { y: 'length', z: 'width' },
  flat: { x: 'length', y: 'width' },
};

/** Posun souřadnice podél osy: hrany za středem kusu o změnu rozměru. */
const mover = (k: LocalBox, axis: Axis, delta: number) => {
  const mid = k[axis] + k[EXTENT[axis]] / 2;
  return (v: number) => (v > mid + 0.5 ? v + delta : v);
};

function stretchBoard(b: Board, axis: Axis, move: (v: number) => number): Board {
  const field = FIELD[b.orientation][axis];
  if (!field) {
    const c = b[axis] + b.thickness / 2;
    return { ...b, [axis]: b[axis] + move(c) - c };
  }
  const [from, to] = [move(b[axis]), move(b[axis] + b[field])];
  return { ...b, [axis]: from, [field]: to - from };
}

function stretchFitting(
  c: Cabinet,
  f: CabinetFitting,
  axis: Axis,
  move: (v: number) => number,
): CabinetFitting {
  const along = alongAxis(c.boards.find((b) => b.id === f.host));
  if (axis === 'z') return f.z === undefined ? f : { ...f, z: move(f.z) };
  return f.x === undefined || along !== axis ? f : { ...f, x: move(f.x) };
}

/** Kus bez korpusu protažený na zadané rozměry; rozměr, který se nemění nebo je jen tloušťkou desky, zůstane. */
export function stretchPiece(c: Cabinet, size: PieceSize): Cabinet {
  const wanted = { x: size.width, y: size.depth, z: size.height };
  return (['x', 'y', 'z'] as const).reduce((acc, axis) => {
    const k = cabinetBox(acc);
    const delta = (wanted[axis] ?? k[EXTENT[axis]]) - k[EXTENT[axis]];
    if (!delta || !acc.boards.some((b) => FIELD[b.orientation][axis] || acc.boards.length > 1)) return acc;
    const move = mover(k, axis, delta);
    return {
      ...acc,
      boards: acc.boards.map((b) => stretchBoard(b, axis, move)),
      ...(acc.fittings && { fittings: acc.fittings.map((f) => stretchFitting(acc, f, axis, move)) }),
    };
  }, c);
}

/** Nejmenší délka a šířka dílce po zmenšení (mm). */
const MIN_BOARD = 20;

/** Zbyly po zmenšení všem dílcům rozumné rozměry a neutekl žádný z obalu kusu? */
export function stretchFits(was: Cabinet, now: Cabinet): boolean {
  const k = cabinetBox(was);
  return now.boards.every(
    (b) =>
      Math.min(b.length, b.width) >= MIN_BOARD && b.x >= k.x - 0.5 && b.y >= k.y - 0.5 && b.z >= k.z - 0.5,
  );
}
