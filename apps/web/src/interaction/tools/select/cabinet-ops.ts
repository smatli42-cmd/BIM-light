// Skříň nástrojem Výběr (nábytek N1a, N1b): klik do půdorysu skříně vybere, tažení posune výběr společnou
// službou (selection.move). Dílec zvolený v info boxu má úchopy (N1b; základ 25 – pohne se uchopená hrana):
// středy hran v rovině desky mění rozměr, střed dílce ho posune; zápis příkazem cabinet.setBoard. Přesun se
// přichytí ke stěnám a k ostatním skříním (připomínka uživatele 2026-12-11; Alt vypne).
import {
  boardBox,
  boardEdges,
  boardGripPoint,
  cabinetFrame,
  dragBoardEdge,
  moveBoardBy,
  snapCabinetMove,
  snapEdges,
  sub,
  toPlan,
  type Board,
  type BoardEdge,
  type Cabinet,
  type Id,
  type Model,
  type SnapEdge,
  type Vec2,
} from '@bim-light/core';
import { pickedBoard } from '../../../session/cabinet-board.ts';
import type { Session } from '../../../session/session.ts';

/** Úchopy jednoho dílce: čtyři hrany a střed (index v obrysu = pořadí dílce × 5 + úchop). */
const GRIPS: readonly (BoardEdge | 'centre')[] = ['x0', 'x1', 'y0', 'y1', 'centre'];
const PER_BOARD = GRIPS.length;

function centre(m: Model, c: Cabinet, b: Board): Vec2 {
  const k = boardBox(b);
  return toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
}

const gripPoint = (m: Model, c: Cabinet, b: Board, g: BoardEdge | 'centre') =>
  g === 'centre' ? centre(m, c, b) : boardGripPoint(m, c, b, g);

/** Dílec po tažení úchopu `index` do bodu. */
function dragged(m: Model, c: Cabinet, index: number, point: Vec2): Board | null {
  const b = c.boards[Math.floor(index / PER_BOARD)];
  const g = GRIPS[index % PER_BOARD];
  if (!b || !g) return null;
  return g === 'centre'
    ? moveBoardBy(m, c, b, sub(point, centre(m, c, b)))
    : dragBoardEdge(m, c, b, g, point);
}

/** Hrany pro přichycení: počítají se jednou na model a výběr, ne při každém pohybu myši. */
let edgeCache: { model: Model; key: string; edges: SnapEdge[] } | null = null;

export function edgesFor(s: Session, ids: Id[]): SnapEdge[] {
  const key = `${s.storeyId}|${ids.join(',')}`;
  if (edgeCache?.model !== s.model || edgeCache.key !== key)
    edgeCache = { model: s.model, key, edges: snapEdges(s.model, s.storeyId, new Set(ids)) };
  return edgeCache.edges;
}

/** Dosah přichycení nábytku na obrazovce (px). */
export const SNAP_PX = 12;

export const CABINET_OPS = {
  /** Posun tažením dorovnaný přichycením ke stěnám a skříním. */
  snap: (s: Session, ids: Id[], v: Vec2): Vec2 =>
    snapCabinetMove(s.model, ids, v, s.viewport.px(SNAP_PX), edgesFor(s, ids)),
  ids: (s: Session) => s.selection.of('cabinetIds'),
  select: (s: Session, id: Id) => s.selection.only('cabinetIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('cabinetIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { cabinetIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) => {
    const c = s.model.cabinets[id];
    const b = c && dragged(s.model, c, index, point);
    if (!c || !b) return null;
    const { id: boardId, role, name, orientation, x, y, z, length, width, thickness } = b;
    const p = { cabinetId: id, boardId, role, name, orientation, x, y, z, length, width, thickness };
    return preview ? s.editor.preview('cabinet.setBoard', p) : (s.run('cabinet.setBoard', p), null);
  },
  /** Body úchopů všech dílců (pořadí jako index úchopu). */
  outline: (m: Model, id: Id): Vec2[] => {
    const c = m.cabinets[id];
    return c ? c.boards.flatMap((b) => GRIPS.map((g) => gripPoint(m, c, b, g))) : [];
  },
};

/** Úchopy dílce zvoleného v info boxu (v px obrazovky). */
export function cabinetGripViews(s: Session) {
  const p = pickedBoard(s);
  if (!p) return null;
  const bi = p.c.boards.indexOf(p.b);
  const live: readonly (BoardEdge | 'centre')[] = [...boardEdges(p.b), 'centre'];
  return GRIPS.flatMap((g, k) =>
    live.includes(g)
      ? [
          {
            kind: 'cabinet' as const,
            id: p.c.id,
            index: bi * PER_BOARD + k,
            end: 'vertex' as const,
            at: s.viewport.toScreen(gripPoint(s.model, p.c, p.b, g)),
          },
        ]
      : [],
  );
}
