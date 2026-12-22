// Vykreslení okna Editoru 2D (ED2): papír, rastr (F7), kresba bloku stejnou funkcí jako na výkrese
// (drawPaperDraft – tloušťka a barva čáry, jak vyjde na výkrese; Skutečná tloušťka čar vypnutá = vlasové
// čáry), pomocné kóty (modře, netisknou se), bod vložení (kroužek s křížem) a náhledy nástrojů.
import { drawMarked } from '../../render/highlight.ts';
import { drawBlockDim, drawPaperDraft, paperDrafts, sheetLook, type Primitive } from '@bim-light/core';
import { shownInEditor } from '../../session/editor2d-layers.ts';
import { liveProfileCheck } from '../../session/profile-check.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawGrid } from '../../render/grid.ts';
import { AUX, drawSnapMarker } from '../../render/overlay.ts';
import { drawDrawing, drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import { outlineUnderlay } from '../../session/part-outline.ts';
import type { Editor2DInput } from './host.ts';
import { paintOutlineFrame } from './paint-outline.ts';

/** Barva značky bodu vložení (jen obrazovka, nikdy výkres). */
const BASE_MARK = '#c62828';

function paintBase(ctx: CanvasRenderingContext2D, h: Editor2DInput) {
  const b = h.block;
  if (!b) return;
  const p = h.v.toScreen(b.base);
  ctx.strokeStyle = BASE_MARK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
  ctx.moveTo(p.x - 11, p.y);
  ctx.lineTo(p.x + 11, p.y);
  ctx.moveTo(p.x, p.y - 11);
  ctx.lineTo(p.x, p.y + 11);
  ctx.stroke();
  const at = h.mode === 'base' ? h.baseAt : null;
  if (at) drawSnapMarker(ctx, h.v.toScreen(at.point), at.label ?? 'bod vložení');
}

function paintDims(r: RenderContext, s: Session, h: Editor2DInput) {
  const b = h.block;
  if (!b) return;
  h.dims.check();
  for (const d of Object.values(b.dims ?? {})) {
    const mark = h.dims.markOf(d, h.cursor?.at);
    for (const p of drawBlockDim(s.model, b, d)) {
      if (mark) drawMarked(r, p, mark);
      else drawPrimitive(r, p, AUX);
    }
  }
  const preview = h.mode === 'dim' ? h.dims.draft() : null;
  if (preview)
    for (const p of drawBlockDim(s.model, b, { ...preview, id: 'náhled' })) drawPrimitive(r, p, AUX);
  r.ctx.fillStyle = AUX;
  for (const k of h.dims.picks) {
    const q = h.v.toScreen(k.at);
    r.ctx.beginPath();
    r.ctx.arc(q.x, q.y, 4, 0, Math.PI * 2);
    r.ctx.fill();
  }
  const mark = h.mode === 'dim' ? h.dims.hoverMark() : null;
  if (mark) drawSnapMarker(r.ctx, h.v.toScreen(mark.point), mark.label);
}

/** Místa chyb obrysu profilu (ED5): červený kroužek, jen obrazovka. */
function paintProfileIssues(ctx: CanvasRenderingContext2D, s: Session, h: Editor2DInput) {
  const r = liveProfileCheck(s.model, h.blockId);
  if (!r || r.ok) return;
  ctx.strokeStyle = BASE_MARK;
  ctx.lineWidth = 2;
  for (const i of r.issues) {
    if (!i.at) continue;
    const p = h.v.toScreen(i.at);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, 2 * Math.PI);
    ctx.stroke();
  }
}

/** Celé okno na plátno. */
export function paintEditor2D(ctx: CanvasRenderingContext2D, s: Session, h: Editor2DInput) {
  const v = h.v;
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, v.width, v.height);
  // Rastr F7: mm papíru u symbolu, cm u kresby v mm modelu; drawGrid sám zředí po 10.
  if (s.options.grid > 0) drawGrid(ctx, v, h.block?.units === 'model' ? 10 : 1, s.paper);
  const under = outlineUnderlay(s);
  if (under) paintOutlineFrame(ctx, under, (p) => v.toScreen(p), s.paper);
  const look = sheetLook(s.model.display);
  // Skrytá hladina se nekreslí, zamčená ano (jen nejde vybrat – ED2b, AutoCAD).
  const shown = paperDrafts(s.model, 'block', h.blockId).filter((d) => shownInEditor(s, d));
  const prims: Primitive[] = shown.flatMap((d) => drawPaperDraft(s.model, d, look, { x: 0, y: 0 }));
  const r: RenderContext = {
    ctx,
    v,
    pens: s.model.display.penTable,
    paper: s.paper,
    hairline: !s.screen.trueWeight,
    scale: 1,
  };
  drawDrawing(r, { scale: 1, primitives: prims });
  paintDims(r, s, h);
  paintBase(ctx, h);
  paintProfileIssues(ctx, s, h);
  h.draft.overlay(r, () => undefined);
}
