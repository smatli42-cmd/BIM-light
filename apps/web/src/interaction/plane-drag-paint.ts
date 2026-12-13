// Kresba pomůcek tahu v rovině plochy (standard-rucni-kresleni 2.5, 2.11): značka a popisek přichycení,
// vodítka a rozepsané číslo u kurzoru – stejné funkce jako půdorys (render/overlay.ts).
import type { Vec2 } from '@bim-light/core';
import { AUX, drawGuideLines, drawSnapMark } from '../render/overlay.ts';
import { uiPx } from '../session/ui-scale.ts';
import type { PlaneDragView } from './plane-drag.ts';

export function paintPlaneDrag(
  ctx: CanvasRenderingContext2D,
  toScreen: (p: Vec2) => Vec2,
  view: PlaneDragView,
  cursor: Vec2 | null,
) {
  drawGuideLines(
    ctx,
    view.guides.map(([a, b]) => [toScreen(a), toScreen(b)] as const),
  );
  if (view.snap) drawSnapMark(ctx, toScreen(view.snap.point), view.snap.label);
  if (view.typed === null || !cursor) return;
  const text = `${view.typed} mm ↵`;
  ctx.save();
  ctx.font = `${uiPx(12)}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 8;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(cursor.x + 12, cursor.y + 8, w, uiPx(18));
  ctx.strokeStyle = AUX;
  ctx.strokeRect(cursor.x + 12, cursor.y + 8, w, uiPx(18));
  ctx.fillStyle = AUX;
  ctx.fillText(text, cursor.x + 16, cursor.y + 8 + uiPx(13));
  ctx.restore();
}
