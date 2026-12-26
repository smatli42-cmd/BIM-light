// Tah nohy nebo přidaného lubu stolu ve velkém pohledu (připomínka uživatele 2026-12-26 / nohy 3) přes společnou službu
// tahu: s volbou Všechny nohy jdou rohové souměrně, s Jen tahle jen uchopená. Přichycení počítá jádro (dragBar),
// Alt = volně, číslo = posun o délku, Esc zruší, celý tah = jeden krok Zpět. U vybrané nohy jsou živé míry od hran desky.
import {
  barDims,
  dragBar,
  editorBoardsAt,
  isMovableBar,
  isTable,
  pickedProfilePart,
  viewMap,
  type Cabinet,
  type CabinetProfilePart,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { flag } from '../../flags.ts';
import type { PlaneDragHost, PlaneDragStep } from '../../interaction/plane-drag.ts';
import { SELECT } from '../../render/overlay.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import { legScopeOf } from '../../session/cabinet-leg-tool.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';

/** Noha pod kurzorem, kterou jde táhnout: vybraná má přednost, jinak nejbližší díl; pod panelem jen vybraná. */
function grabbed(
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  v: Viewport,
  w: Vec2,
  covered: boolean,
): string | null {
  const under = editorBoardsAt(s.model, cutCabinet(c), kind, w, 5 / v.s);
  const id = under.find((x) => pickedBoardsOf(c.id).includes(x)) ?? (covered ? null : under[0]);
  return id && isMovableBar(c, pickedProfilePart(c, id)) ? id : null;
}

/** Souřadnice, kterou v pohledu není vidět, se netáhne. */
function target(kind: EditorViewKind, p: CabinetProfilePart, d: Vec2) {
  const [x, y] = [p.path[0]?.x ?? 0, p.path[0]?.y ?? 0];
  if (kind === 'plan') return { x: x + d.x, y: y + d.y };
  return kind === 'front' ? { x: x + d.x } : { y: y + d.x };
}

/** Hostitel tahu nohy pod kurzorem (null = nic k tažení). */
export function tableLegDragHost(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  click: () => void,
  /** Před nohou je panel nebo díl. */
  covered = false,
): PlaneDragHost | null {
  const c = s.model.cabinets?.[id];
  if (!c || !isTable(c) || !flag('nabytek-menu')) return null;
  const w0 = v.toWorld(q);
  const pickId = grabbed(s, c, kind, v, w0, covered);
  if (!pickId) return null;
  const from = (w: Vec2) => viewMap(s.model, c, kind).from(w);
  const p0 = from(w0);
  const leg = pickedProfilePart(c, pickId)?.gen?.startsWith('table:leg:') ?? false;
  const all = leg && legScopeOf(id) === 'vsechny';
  let mark: ReturnType<Session['editor']['mark']> | null = null;
  return {
    axis: kind === 'plan' ? null : 'x',
    begin: () => {
      mark = s.editor.mark();
      pickBoard(s, id, pickId);
    },
    rollback: () => void (mark && s.editor.rollback(mark)),
    apply(d, free): PlaneDragStep | null {
      const now = s.model.cabinets?.[id];
      const part = now && pickedProfilePart(now, pickId);
      if (!now || !part) return null;
      const p = from({ x: w0.x + d.x, y: w0.y + d.y });
      const to = target(kind, part, { x: p.x - p0.x, y: p.y - p0.y });
      const r = dragBar(s.model, now, part, to, { all, free, tol: 8 / v.s });
      if (!r) return null;
      const { label, ...at } = r;
      s.run('cabinet.setTableLeg', { cabinetId: id, partId: part.id, ...(all && { all }), ...at });
      const shown =
        kind === 'plan'
          ? { x: r.x ?? p.x, y: r.y ?? p.y }
          : { x: (kind === 'front' ? r.x : r.y) ?? p.x, y: p0.y };
      return { at: viewMap(s.model, c, kind).to(shown), label: label || null };
    },
    cancel: () => s.changed(),
    commit: () => {
      if (mark) s.editor.squash(mark, all ? 'Posunout nohy' : leg ? 'Posunout nohu' : 'Posunout lub');
      s.changed();
    },
    click,
  };
}

/** Živé míry vybrané nohy nebo přidaného lubu od hran desky; číslo jde klikem přepsat (DimInput). */
export function paintTableLegDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  kind: EditorViewKind,
): DimLabel[] {
  const [one, more] = pickedBoardsOf(c.id);
  const part = one && !more ? pickedProfilePart(c, one) : undefined;
  if (!part || !flag('nabytek-menu') || !isMovableBar(c, part)) return [];
  dimStyle(ctx, SELECT);
  return barDims(m, c, kind, part).map((d) => paintDim(ctx, v, d));
}
