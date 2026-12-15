// Náhled úpravy 2D kresby na ploše mimo půdorys (okno řezu, papír; ED1): kresba po úpravě barvou náhledu,
// zadané body křížkem, pomocné čáry a značka přichycení – stejné značky jako v půdorysu (overlay.ts).
import type { DraftItem, Primitive, Vec2 } from '@bim-light/core';
import type { SurfaceEdit } from '../interaction/tools/draft-edit/surface.ts';
import { AUX, drawSnapMarker, seg } from './overlay.ts';
import { drawPrimitive, type RenderContext } from './primitives.ts';
import { drawMarked } from './highlight.ts';

export function drawEditPreview(
  r: RenderContext,
  edit: SurfaceEdit,
  toScreen: (p: Vec2) => Vec2,
  draw: (d: DraftItem) => readonly Primitive[],
) {
  const pv = edit.preview();
  if (!pv) return;
  for (const d of pv.marked) for (const p of draw(d)) drawMarked(r, p, 'hover');
  for (const d of pv.drafts) for (const p of draw(d)) drawPrimitive(r, p, AUX);
  const ctx = r.ctx;
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1;
  for (const [a, b] of pv.lines) seg(ctx, toScreen(a), toScreen(b));
  for (const m of pv.markers) {
    const p = toScreen(m);
    seg(ctx, { x: p.x - 6, y: p.y }, { x: p.x + 6, y: p.y });
    seg(ctx, { x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 6 });
  }
  if (pv.cur && pv.label) drawSnapMarker(ctx, toScreen(pv.cur), pv.label);
}
