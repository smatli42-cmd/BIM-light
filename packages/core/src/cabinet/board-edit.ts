// Úpravy dílce v půdorysu (nábytek N1b; základ 25 – pohne se uchopený konec, ostatní stojí): úchopy na
// středech hran obdélníku dílce, tažení hrany změní rozměr dílce v rovině půdorysu, tažení dílce ho posune.
// Jen výpočet nového dílce; zápis dělá příkaz cabinet.setBoard (jedna akce = jeden krok Zpět).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardBox, boardFromBox, cabinetBox, cabinetFrame, toLocal, toPlan, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

/** Hrana dílce v lokální soustavě: x0 levá, x1 pravá, y0 přední, y1 zadní. */
export type BoardEdge = 'x0' | 'x1' | 'y0' | 'y1';

/** Nejmenší rozměr dílce po tažení (mm). */
export const MIN_BOARD = 1;

/** Hrany, kterými jde táhnout: jen rozměry v rovině desky (tloušťka se mění v info boxu). */
export function boardEdges(b: Board): BoardEdge[] {
  if (b.orientation === 'front') return ['x0', 'x1'];
  if (b.orientation === 'side') return ['y0', 'y1'];
  return ['x0', 'x1', 'y0', 'y1'];
}

/** Úchop hrany v půdorysu (střed hrany). */
export function boardGripPoint(model: Model, c: Cabinet, b: Board, e: BoardEdge): Vec2 {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  const mx = k.x + k.dx / 2;
  const my = k.y + k.dy / 2;
  if (e === 'x0') return toPlan(f, k.x, my);
  if (e === 'x1') return toPlan(f, k.x + k.dx, my);
  if (e === 'y0') return toPlan(f, mx, k.y);
  return toPlan(f, mx, k.y + k.dy);
}

const mm = (v: number) => Math.round(v);

/** Kvádr s hranou e posunutou do bodu q (lokální souřadnice); nejmenší rozměr MIN_BOARD. */
function edgeMoved(k: LocalBox, e: BoardEdge, q: Vec2): LocalBox {
  if (e === 'x0') {
    const x = Math.min(mm(q.x), k.x + k.dx - MIN_BOARD);
    return { ...k, x, dx: k.x + k.dx - x };
  }
  if (e === 'x1') return { ...k, dx: Math.max(MIN_BOARD, mm(q.x) - k.x) };
  if (e === 'y0') {
    const y = Math.min(mm(q.y), k.y + k.dy - MIN_BOARD);
    return { ...k, y, dy: k.y + k.dy - y };
  }
  return { ...k, dy: Math.max(MIN_BOARD, mm(q.y) - k.y) };
}

/** Dílec po tažení hrany do bodu půdorysu; protější hrana stojí. */
export function dragBoardEdge(model: Model, c: Cabinet, b: Board, e: BoardEdge, point: Vec2): Board {
  const q = toLocal(cabinetFrame(model, c), point);
  return boardFromBox(b, edgeMoved(boardBox(b), e, q));
}

/** Posun dílce o vektor v půdorysu (převedený do lokální soustavy skříně, zaokrouhlený na mm). */
export function moveBoardBy(model: Model, c: Cabinet, b: Board, v: Vec2): Board {
  const f = cabinetFrame(model, c);
  const d = { x: v.x * f.ex.x + v.y * f.ex.y, y: v.x * f.ey.x + v.y * f.ey.y };
  return { ...b, x: mm(b.x + d.x), y: mm(b.y + d.y) };
}

/** Osa tloušťky dílce (kvádr: x u boku, y u svislého podélného, z u vodorovného). */
const THICK_AXIS = { side: 'x', front: 'y', flat: 'z' } as const;

/**
 * Poloha dílce po změně tloušťky (připomínka uživatele 2026-12-13): dílec na vnější hraně skříně drží vnější
 * líc – zeslabení jde dovnitř a vnější rozměr korpusu se nemění. Ostatní dílce drží spodní / levý / přední líc.
 */
export function thinnedPosition(c: Cabinet, b: Board, thickness: number): Partial<Board> {
  const a = THICK_AXIS[b.orientation];
  const d = a === 'x' ? 'dx' : a === 'y' ? 'dy' : 'dz';
  const k = boardBox(b);
  const box = cabinetBox(c);
  const atMax = Math.abs(k[a] + k[d] - (box[a] + box[d])) < 0.5;
  const atMin = Math.abs(k[a] - box[a]) < 0.5;
  return atMax && !atMin ? { [a]: b[a] + b.thickness - thickness } : {};
}

/** Rozměry dílce v půdorysu pro dočasné kóty: hrany x a y v půdorysu s délkou (mm). */
export function boardPlanDims(model: Model, c: Cabinet, b: Board): { a: Vec2; b: Vec2; length: number }[] {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  return [
    { a: toPlan(f, k.x, k.y), b: toPlan(f, k.x + k.dx, k.y), length: k.dx },
    { a: toPlan(f, k.x + k.dx, k.y), b: toPlan(f, k.x + k.dx, k.y + k.dy), length: k.dy },
  ];
}
