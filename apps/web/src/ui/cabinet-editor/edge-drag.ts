// Tah hrany vybraného dílce v pohledech editoru atypu (navrh-atyp-nabytek-2 3.5, A1b): úchopy na středech
// hran jediného vybraného dílce; tah přes společnou službu (standard-rucni-kresleni RK2 – Alt bez přichycení,
// číslo = posun o délku, Esc), přichycení k líci jiného dílce a délka dílce v popisku počítá jádro
// (edgeDragStep). Celý tah = jeden krok Zpět.
import { edgeDragStep, edgeGrips, type EdgeGrip, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import { flag } from '../../flags.ts';
import { SELECT } from '../../render/overlay.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';

const GRIP_PX = 7;

/** Úchopy hran jediného vybraného dílce (přepínač atyp-a1). */
export function boardGrips(
  s: Session,
  id: string,
  kind: EditorViewKind,
): { boardId: string; grips: EdgeGrip[] } | null {
  const picked = pickedBoardsOf(id);
  const c = s.model.cabinets?.[id];
  if (!flag('atyp-a1') || picked.length !== 1 || !c) return null;
  const boardId = picked[0] as string;
  return { boardId, grips: edgeGrips(s.model, c, kind, boardId) };
}

/** Hostitel tahu hrany pod kurzorem (null = žádný úchop). */
export function edgeDragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  click: () => void,
): PlaneDragHost | null {
  const own = boardGrips(s, id, kind);
  const g = own?.grips.find((x) => {
    const p = v.toScreen(x.at);
    return Math.hypot(p.x - q.x, p.y - q.y) <= GRIP_PX;
  });
  if (!own || !g) return null;
  const w0 = v.toWorld(q);
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    axis: kind === 'plan' ? null : g.axis,
    begin: () => void (mark = s.editor.mark()),
    rollback: () => void (mark && s.editor.rollback(mark)),
    apply(d, free) {
      const c = s.model.cabinets?.[id];
      if (!c) return null;
      const w = { x: w0.x + d.x, y: w0.y + d.y };
      const st = edgeDragStep(s.model, c, kind, own.boardId, g.edge, w0, w, free, 8 / v.s);
      if (st.command) s.run(st.command.name, st.command.params);
      return { at: st.at, label: st.label, guides: st.guides };
    },
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, 'Posunout hranu dílce');
      s.changed();
    },
    click,
  };
}

/** Úchopy hran vybraného dílce (čtverečky). */
export function paintEdgeGrips(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  id: string,
  kind: EditorViewKind,
) {
  const own = boardGrips(s, id, kind);
  if (!own) return;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 1.5;
  for (const g of own.grips) {
    const p = v.toScreen(g.at);
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
  }
}
