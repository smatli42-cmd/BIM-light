// Tah hrany desky stolu (atyp A4, příklad 3): změna desky přes cabinet.setBoard / setBoardEdge nezamkne
// desku, ale změní rozměry stolu – podnož se přizpůsobí (vygenerovaná), zamčená noha zůstane. Tah levé
// nebo přední hrany posune počátek stolu; doplňky (předměty na dílcích, J3) zůstanou na svém místě
// v půdorysu (Rozhodl Code J3 4) – vyjde-li pak výřez mimo desku, předmět se uvolní (mount-follow.ts).
import { withShiftedCutouts } from '../../cabinet/board-cutouts.ts';
import { cabinetFrame, toPlan } from '../../cabinet/frame.ts';
import { rebuildTable, tableOutline } from '../../cabinet/table-build.ts';
import { shiftedContent } from '../../cabinet/shift-origin.ts';
import { isTable, TABLE_TOP, type TableParams } from '../../cabinet/table.ts';
import { tableProblem } from '../../cabinet/table-shapes.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Contour } from '../../profile/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { keepItemsInPlan } from './keep-items.ts';
import { cabinetOf, putCabinet } from './shared.ts';

interface TopIn {
  cabinetId: Id;
  boardId: string;
  x?: number;
  y?: number;
  z?: number;
  length?: number;
  width?: number;
  thickness?: number;
  locked?: boolean;
  [k: string]: unknown;
}

const GEOMETRY = new Set(['cabinetId', 'boardId', 'x', 'y', 'z', 'length', 'width', 'thickness']);

/** Model s novým stolem, když jde o tah desky nezamčeného stolu; jinak null (běžná úprava dílce). */
export function resizeTableTop(model: Model, p: TopIn): Model | null {
  const c = cabinetOf(model, p.cabinetId);
  if (!isTable(c) || !c.table) return null;
  const b = c.boards.find((x) => x.id === p.boardId);
  if (!b || b.gen !== TABLE_TOP || b.locked) return null;
  if (Object.keys(p).some((k) => p[k] !== undefined && !GEOMETRY.has(k))) return null;
  // Tloušťka: horní líc desky drží výšku stolu, podnož se přizpůsobí (tvar desky zůstane).
  const t = p.thickness ?? b.thickness;
  if (p.z !== undefined && p.z !== b.z && Math.abs(p.z + t - b.z - b.thickness) > 0.5) return null;
  if (t !== b.thickness && (t < 12 || t > 80))
    fail('invalid', `Deska stolu může mít tloušťku 12–80 mm, ne ${t}`);
  const roles = { ...c.roles, tableTop: { ...c.roles.tableTop, thickness: t } };
  const [dx, dy] = [(p.x ?? b.x) - b.x, (p.y ?? b.y) - b.y];
  let width = Math.round(p.length ?? b.length);
  let depth = Math.round(p.width ?? b.width);
  if (c.table.shape === 'round') width = depth = width !== b.length ? width : depth;
  const own = t === b.thickness ? c : { ...c, roles };
  return retable(model, own, { ...c.table, width, depth }, { dx, dy, top: b });
}

interface Retable {
  /** Posun počátku stolu ve vlastní soustavě. */
  readonly dx: number;
  readonly dy: number;
  readonly top: Board;
  /** Nový tvar desky (null = obdélník); chybí = dosavadní. */
  readonly want?: Contour | null;
}

/** Stůl s novými rozměry; posun počátku nechá zamčené a ruční dílce, kóty a výřezy desky na místě v půdorysu. */
function retable(model: Model, c: Cabinet, table: TableParams, { dx, dy, top, want }: Retable): Model {
  const why = tableProblem(model, c.roles, { ...table, outline: tableOutline(c, table, want) });
  if (why) fail('invalid', why);
  const f = cabinetFrame(model, c);
  // Přestavba přepíše jen generované dílce.
  const shifted = shiftedContent(c, dx, dy);
  const boards = shifted.boards.map((x) =>
    x.id === top.id ? { ...x, ...withShiftedCutouts(top, dx, dy) } : x,
  );
  const moved = { ...shifted, position: toPlan(f, dx, dy), boards };
  const out = putCabinet(model, rebuildTable(model, moved, table, want));
  return dx || dy ? keepItemsInPlan(model, out, c.id) : out;
}

/** Deska stolu, kterou staví generátor (ručně zamčená je běžný dílec). */
export const isFreeTableTop = (c: Cabinet, b: Board): boolean =>
  isTable(c) && !!c.table && b.gen === TABLE_TOP && !b.locked;

/**
 * Obrys desky stolu nakreslený nebo zadaný (menu nábytku E6): desku nezamkne, stůl převezme obal obrysu a podnož se
 * přizpůsobí. null = nejde o desku nezamčeného stolu (běžný dílec). `c` už má na desce nový obrys `b`.
 */
export function reshapeTableTop(model: Model, c: Cabinet, was: Board, b: Board): Model | null {
  if (!c.table || !isFreeTableTop(c, was)) return null;
  const [dx, dy] = [b.x - was.x, b.y - was.y];
  const table: TableParams = { ...c.table, shape: 'rect', width: b.length, depth: b.width };
  // Výřezy desky už posunul nový obrys, posun počátku je vrátí na místo.
  const back = { ...b, x: was.x, y: was.y, ...withShiftedCutouts(b, -dx, -dy) };
  const own = { ...c, boards: c.boards.map((x) => (x.id === b.id ? back : x)) };
  return retable(model, own, table, { dx, dy, top: back, want: b.outline ?? null });
}
