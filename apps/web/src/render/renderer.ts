// Jeden snímek výkresu: kresba pohledu z jádra (základ 4), výběr, náhledy a pomocné značky.
import { drawHotSidePlan } from './box-side.ts';
import { drawHoveredAlong, drawIssueMarks } from './footing-marks.ts';
import { drawRoofLabels } from './roof-labels.ts';
import { drawFrameLocks } from './frame-locks.ts';
import {
  dimensionFacts,
  drawDimension,
  drawFreeDimension,
  openingDimOptions,
  type Model,
  type Primitive,
  dimensionLookIn,
} from '@bim-light/core';
import { windowFooting } from '../session/footing-along.ts';
import type { Session } from '../session/session.ts';
import { gripViews, permDimViews, slabGripViews } from '../interaction/hits.ts';
import { tempDimViews } from '../interaction/temp-layout.ts';
import { joinMarkers } from '../interaction/join-markers.ts';
import { pickedSlabEdge, slabEdgeMarks } from '../interaction/slab-edge-marks.ts';
import { drawPickedEdge, drawSlabMarks } from './slab-marks.ts';
import { drawGrid } from './grid.ts';
import { PAPER_BG } from './paper.ts';
import { drawDrawing, drawPrimitive, type RenderContext } from './primitives.ts';
import { drawHiddenLines, drawMain, drawRevealed, drawTrace } from './screen-layers.ts';
import { viewDrawing } from './drawings.ts';
import { windowFlipGrips } from '../interaction/tools/select/window-flip.ts';
import {
  AUX,
  drawGrips,
  drawJoinMarkers,
  drawOverlay,
  drawFootingSelection,
  drawWallOutlines,
  SELECT,
} from './overlay.ts';
import { drawLock, drawTempDim } from './overlay-dims.ts';
import { assemblyExtras, outlined } from './outlines.ts';
import { drawMarked, type Mark } from './highlight.ts';
import { facadeLit } from '../session/facade-lit.ts';
import { markedSelection, markOf, markOwner } from './marks.ts';
import { draftGripViews } from '../interaction/tools/select/draft-modes.ts';

function drawModel(
  r: RenderContext,
  s: Session,
  model: Model,
  hidden: readonly string[],
  hover: ReadonlySet<string>,
) {
  const drawing = viewDrawing(s, model, s.viewId);
  const marks = {
    selected: new Set(markedSelection(s.selection)),
    hover,
    flash: new Set(s.flashDims),
  };
  const plain: Primitive[] = [];
  const marked: [Primitive, Mark][] = [];
  for (const p of drawing.primitives) {
    const id = markOwner(model, p);
    if (id && hidden.includes(id)) continue;
    const mark = markOf(model, p, marks);
    if (mark) marked.push([p, mark]);
    else plain.push(p);
  }
  drawMain(r, s, { scale: drawing.scale, primitives: plain });
  // Zvýraznění pod kurzorem a výběr: barva + ztluštění (standard ručního kreslení 2.14).
  for (const [p, m] of marked) drawMarked(r, p, m);
  drawRevealed(r, s, model, drawing);
  drawHiddenLines(r, s, s.viewId);
}

export function render(ctx: CanvasRenderingContext2D, s: Session) {
  const v = s.viewport;
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, v.width, v.height);
  if (s.options.grid) drawGrid(ctx, v, s.options.grid, s.paper);
  const o = s.tool.overlay();
  const hidden = o.hiddenDims ?? [];
  const r: RenderContext = {
    ctx,
    v,
    pens: s.model.display.penTable,
    scale: s.view.scale,
    paper: s.paper,
    hairline: !s.screen.trueWeight,
  };
  const model = o.previewModel ?? s.model;
  if (!s.screen.trace.over) drawTrace(r, s, model);
  drawModel(r, s, model, hidden, new Set(s.cursor.inside ? (o.hover ?? []) : []));
  if (s.screen.trace.over) drawTrace(r, s, model);
  const sel = s.selection;
  drawFootingSelection(ctx, s, sel.of('footingIds'), model);
  drawIssueMarks(ctx, s);
  drawHoveredAlong(ctx, s);
  drawWallOutlines(ctx, s, [...outlined(sel), ...assemblyExtras(model, sel)], SELECT, 2, model);
  drawHotSidePlan(ctx, s);
  drawWallOutlines(ctx, s, facadeLit(s), AUX, 3, model);
  drawRoofLabels(ctx, s, model);
  drawFrameLocks(ctx, s, model);
  for (const d of o.draftDims ?? []) {
    const look = dimensionLookIn(s.model.display, s.view, dimensionFacts(d));
    const opts = openingDimOptions(s.model.display, s.view);
    for (const p of drawDimension(s.model, d, s.view.scale, look, opts)) drawPrimitive(r, p, AUX);
  }
  if (o.freeDim) {
    const look = dimensionLookIn(
      s.model.display,
      s.view,
      dimensionFacts({ id: 'náhled', annotationLayerId: '' }),
    );
    for (const p of drawFreeDimension(s.model, o.freeDim, s.view.scale, look)) drawPrimitive(r, p, AUX);
  }
  for (const t of o.tempDims ?? []) drawTempDim(ctx, t);
  if (s.tool.id === 'select') {
    const flash = new Set(s.flashDims);
    // Zámeček jen u vybrané kóty (jako Revit) a u kóty, která právě brání změně (pokyn uživatele 2026-11-27).
    const locks = new Set([...s.selection.dims, ...flash]);
    if (locks.size) for (const d of permDimViews(s, hidden, locks)) drawLock(ctx, d, flash.has(d.id));
    for (const t of tempDimViews(s, model)) drawTempDim(ctx, t);
    const flips = windowFlipGrips(s).map((g) => ({ end: 'flip', at: g.at, dir: g.dir }));
    drawGrips(ctx, [...gripViews(s), ...slabGripViews(s), ...draftGripViews(s), ...flips]);
    drawJoinMarkers(ctx, joinMarkers(s));
    drawPickedEdge(ctx, pickedSlabEdge(s));
    drawSlabMarks(ctx, slabEdgeMarks(s));
  }
  drawOverlay(ctx, s, o);
}

/** Neaktivní okno: jen kresba jeho pohledu (bez nástrojů a pomocných značek, výběr jen u rozvinutého pasu). */
export function renderPassive(ctx: CanvasRenderingContext2D, s: Session, index: number) {
  const w = s.windows[index];
  const view = w ? s.model.views[w.viewId] : undefined;
  if (!w || !view) return;
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, w.viewport.width, w.viewport.height);
  const r: RenderContext = {
    ctx,
    v: w.viewport,
    pens: s.model.display.penTable,
    scale: view.scale,
    paper: s.paper,
    hairline: !s.screen.trueWeight,
  };
  drawDrawing(r, viewDrawing(s, s.model, view.id));
  drawHiddenLines(r, s, view.id);
  // Vedle rozvinutého pasu je v půdorysu dál vidět, o který pas a odskok jde.
  if (windowFooting(s, s.active)) {
    const plan = { view, viewport: w.viewport };
    drawFootingSelection(ctx, plan, s.selection.of('footingIds'), s.model);
    drawHoveredAlong(ctx, s, plan);
  }
}
