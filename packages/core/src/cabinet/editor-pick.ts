// Výběr dílců v editoru skříně (připomínka uživatele 2026-12-11 / 6): všechny dílce pod bodem kteréhokoli
// pohledu (čelo, řez, půdorys) seřazené od pozorovatele – opakovaný klik na totéž místo jimi prochází.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { editorBoardRects, type CabinetEditorDrawing } from './editor-view.ts';
import { boardBox, cabinetFrame, toLocal } from './frame.ts';
import { inFace, partsAtPlan } from './part-pick.ts';
import { cabinetRails } from './rails.ts';
import { isTable } from './table.ts';
import type { Cabinet } from './types.ts';

/** Id dílců pod bodem p (souřadnice kresby pohledu), nejbližší k pozorovateli první; tol = přesah. */
export function editorBoardsAt(
  m: Model,
  c: Cabinet,
  view: CabinetEditorDrawing,
  p: Vec2,
  tol = 0,
  at?: number,
): string[] {
  if (view === 'plan') {
    // Půdorys: shora – nejvyšší dílec první.
    const q = toLocal(cabinetFrame(m, c), p);
    const rails = cabinetRails(c).map((r) => ({ b: { id: r.id }, k: r.box }));
    const boards = [...c.boards.map((b) => ({ b, k: boardBox(b) })), ...rails]
      .filter(
        ({ k }) => q.x >= k.x - tol && q.x <= k.x + k.dx + tol && q.y >= k.y - tol && q.y <= k.y + k.dy + tol,
      )
      .map(({ b, k }) => ({ id: b.id, top: k.z + k.dz }));
    // Nohy a luby jsou pod deskou stolu: malý díl má přednost, deska je další klik.
    const first = isTable(c) ? 1e6 : 0;
    const parts = partsAtPlan(m, c, q, tol).map((x) => ({ ...x, top: x.top + first }));
    return [...boards, ...parts].sort((a, b) => b.top - a.top).map((x) => x.id);
  }
  return editorBoardRects(m, c, view, at)
    .filter(({ ring, faces }) => {
      const [a, b] = [ring[0] as Vec2, ring[2] as Vec2];
      const near = p.x >= a.x - tol && p.x <= b.x + tol && p.y >= a.y - tol && p.y <= b.y + tol;
      return near && (!faces || faces.some((face) => inFace(face, p, tol)));
    })
    .sort((a, b) => a.near - b.near)
    .map((r) => r.boardId);
}
