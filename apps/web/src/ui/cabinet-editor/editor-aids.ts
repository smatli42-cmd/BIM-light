// Pomůcky velkého pohledu editoru skříně (standard-rucni-kresleni RK2): obrysy výřezů dílců v rovině výkresu,
// náhled vkládaného výřezu, značka a popisek přichycení, vodítka a rozepsané číslo běžícího tahu.
import {
  boardPlaneMap,
  boardPlaneView,
  cutoutPolygon,
  type Cabinet,
  type EditorSnapHit,
  type Model,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { paintPlaneDrag } from '../../interaction/plane-drag-paint.ts';
import { AUX, AUX_LIGHT, drawSnapMarker, seg } from '../../render/overlay.ts';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { placeGhost } from './board-cutout-place.ts';
import type { EditorViewKind } from './editor-drawing.ts';
import type { Ui } from './editor-input.ts';
import { paintEdgeGrips } from './edge-drag.ts';
import { paintFaceTool } from './face-tool.ts';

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

/** Výřezy dílců, které v tomto pohledu leží v rovině výkresu (dílec v pohledu výřez zatím nekreslí). */
function paintCutouts(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  kind: EditorViewKind,
) {
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.25;
  for (const b of c.boards) {
    if (boardPlaneView(b) !== kind || !b.cutouts?.length) continue;
    const map = boardPlaneMap(m, c, b);
    for (const cut of b.cutouts)
      ring(
        ctx,
        v,
        cutoutPolygon(cut).map((p) => map.to(p)),
      );
  }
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
  paintCutouts(ctx, v, s.model, c, kind);
  const g = ui.place ? placeGhost(s, c.id, kind, v, ui.place, ui.placeAlt) : null;
  if (g) {
    ctx.setLineDash([6, 3]);
    ctx.strokeStyle = g.inside ? AUX : '#c62828';
    ctx.lineWidth = 1.5;
    ring(ctx, v, g.ring);
    ctx.setLineDash([]);
    drawSnapMarker(ctx, v.toScreen(g.at), g.label);
  }
  if (ui.snap && flag('atyp-a1')) paintSnapHit(ctx, v, ui.snap);
  paintEdgeGrips(ctx, v, s, c.id, kind);
  paintFaceTool(ctx, v, s, c.id, kind, ui.facePx ?? null, !!ui.faceShift);
  if (ui.drag) paintPlaneDrag(ctx, (p) => v.toScreen(p), ui.drag.view(), ui.dragPx ?? null);
  ctx.restore();
}
