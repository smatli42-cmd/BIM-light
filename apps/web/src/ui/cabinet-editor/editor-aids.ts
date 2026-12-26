// Pomůcky velkého pohledu editoru skříně (standard-rucni-kresleni RK2): výřezy dílců kreslí jádro jako díry
// v dílci (E4f / 1), tady jen náhled vkládaného výřezu, značka a popisek přichycení, vodítka a rozepsané číslo běžícího tahu.
import type { Cabinet, EditorSnapHit } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { paintPlaneDrag } from '../../interaction/plane-drag-paint.ts';
import { AUX, AUX_LIGHT, drawSnapMarker, seg } from '../../render/overlay.ts';
import type { Session } from '../../session/session.ts';
import { placeGhost } from './board-cutout-place.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import type { Ui } from './editor-input.ts';
import { paintEdgeGrips } from './edge-drag.ts';
import { paintFaceTool } from './face-tool.ts';
import { paintInsideTool } from './inside-tool.ts';
import { paintLegTool } from './leg-tool.ts';
import { paintEditorItems } from '../../interaction/place-editor-view.ts';
import { editorView } from './item-view.ts';

function ring(ctx: CanvasRenderingContext2D, v: Viewport, pts: readonly { x: number; y: number }[]) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = v.toScreen(p);
    if (i) ctx.lineTo(q.x, q.y);
    else ctx.moveTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.stroke();
}

/**
 * Přichycení nástroje Kóta (A1, standard 2.11): obrys dílce / otvoru, ke kterému se bod váže, světle, hrana
 * zásahu výrazně a značka s popiskem („roh otvoru“).
 */
function paintSnapHit(ctx: CanvasRenderingContext2D, v: Viewport, h: EditorSnapHit) {
  if (h.ring) {
    ctx.strokeStyle = AUX_LIGHT;
    ctx.lineWidth = 2;
    ring(ctx, v, h.ring);
  }
  if (h.edge) {
    ctx.strokeStyle = AUX;
    ctx.lineWidth = 3;
    seg(ctx, v.toScreen(h.edge[0]), v.toScreen(h.edge[1]));
  }
  drawSnapMarker(ctx, v.toScreen(h.p), h.label ?? null);
}

/** Vše nad kresbou; vrací počet obrysů výřezů (pro testy). */
export function paintEditorAids(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  ui: Ui,
) {
  ctx.save();
  const g = ui.place ? placeGhost(s, c.id, kind, v, ui.place, ui.placeAlt) : null;
  if (g) {
    ctx.setLineDash([6, 3]);
    ctx.strokeStyle = g.inside ? AUX : '#c62828';
    ctx.lineWidth = 1.5;
    ring(ctx, v, g.ring);
    ctx.setLineDash([]);
    drawSnapMarker(ctx, v.toScreen(g.at), g.label);
  }
  if (ui.snap) paintSnapHit(ctx, v, ui.snap);
  paintEdgeGrips(ctx, v, s, c.id, kind);
  paintFaceTool(ctx, v, s, c.id, kind, ui.facePx ?? null, !!ui.faceShift);
  paintInsideTool(ctx, v, s, c, kind, ui.facePx ?? null);
  paintLegTool(ctx, v, s, c, kind, ui.facePx ?? null, !!ui.placeAlt);
  const view = editorView(s, c.id, kind, v);
  if (view) paintEditorItems(ctx, view);
  if (ui.drag) paintPlaneDrag(ctx, (p) => v.toScreen(p), ui.drag.view(), ui.dragPx ?? null);
  ctx.restore();
}
