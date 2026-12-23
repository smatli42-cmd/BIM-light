// Tah hrany desky stolu (atyp A4, příklad 3): změna desky přes cabinet.setBoard / setBoardEdge nezamkne
// desku, ale změní rozměry stolu – podnož se přizpůsobí (vygenerovaná), zamčená noha zůstane. Tah levé
// nebo přední hrany posune počátek stolu; doplňky (předměty na dílcích, J3) zůstanou na svém místě
// v půdorysu (Rozhodl Code J3 4) – vyjde-li pak výřez mimo desku, předmět se uvolní (mount-follow.ts).
import { withShiftedCutouts } from '../../cabinet/board-cutouts.ts';
import { cabinetFrame, toPlan } from '../../cabinet/frame.ts';
import { rebuildTable } from '../../cabinet/table-build.ts';
import { shiftedContent } from '../../cabinet/shift-origin.ts';
import { isTable, TABLE_TOP, tableProblem } from '../../cabinet/table.ts';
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
  if ((p.z ?? b.z) !== b.z || (p.thickness ?? b.thickness) !== b.thickness) return null;
  const [dx, dy] = [(p.x ?? b.x) - b.x, (p.y ?? b.y) - b.y];
  let width = Math.round(p.length ?? b.length);
  let depth = Math.round(p.width ?? b.width);
  if (c.table.shape === 'round') width = depth = width !== b.length ? width : depth;
  const table = { ...c.table, width, depth };
  const why = tableProblem(model, c.roles, table);
  if (why) fail('invalid', why);
  const f = cabinetFrame(model, c);
  // Posun počátku: zamčené a ruční dílce, kóty a výřezy desky drží polohu v půdorysu (přestavba přepíše jen
  // generované dílce).
  const shifted = shiftedContent(c, dx, dy);
  const boards = shifted.boards.map((x) => (x.id === b.id ? { ...x, ...withShiftedCutouts(b, dx, dy) } : x));
  const moved = { ...shifted, position: toPlan(f, dx, dy), boards };
  const out = putCabinet(model, rebuildTable(model, moved, table));
  return dx || dy ? keepItemsInPlan(model, out, c.id) : out;
}
