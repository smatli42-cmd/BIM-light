// Vykreslení plátna editoru skříně: kresba pohledu z jádra (drawCabinetEditorView, drawView) přes stejné
// vykreslení primitiv jako řez, kóty, výběr a pomůcky nástrojů (vyčleněno z EditorCanvas.tsx, velikost souboru).
import { editorCutLook, type Cabinet, type Model } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { hotBoardOf } from '../../session/cabinet-hot.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import { paintAutoDims } from './auto-dim-overlay.ts';
import { boardDragOn } from './board-drag.ts';
import { paintCut, type CutView } from './cut-drag.ts';
import { paintDimLocks } from './dim-drive.ts';
import { paintEditorAids } from './editor-aids.ts';
import { boardRing, drawingOf, type EditorViewKind } from './editor-drawing.ts';
import type { Ui } from './editor-input.ts';
import { dimStyle, localMarks, paintFrontOverlay, paintPlanDims, type DimLabel } from './front-overlay.ts';
import { paintLegDims } from './leg-drag.ts';
import { paintTableLegDims } from './table-leg-drag.ts';
import { paintUserDims } from './user-dim-overlay.ts';

/** Čísla kót pro testy a čtečky: poloha na plátně a hodnota, automatické i s klíčem. */
export function publishDims(canvas: HTMLCanvasElement, labels: readonly DimLabel[]) {
  const xy = (l: DimLabel) => [Math.round(l.x), Math.round(l.y), l.dim.value];
  const key = (l: DimLabel) => (l.dim.target.kind === 'auto' ? l.dim.target.key : null);
  canvas.dataset['dims'] = JSON.stringify(labels.filter((l) => !key(l)).map(xy));
  canvas.dataset['auto'] = JSON.stringify(labels.filter(key).map((l) => [...xy(l), key(l)]));
}

/** Značka řezu v půdorysu a v čele, její střed a směr pohledu pro testy. */
export function paintCutLine(
  canvas: HTMLCanvasElement,
  r: RenderContext,
  m: Model,
  c: Cabinet,
  view: CutView,
  at: number | null,
) {
  const mid = paintCut(r, m, cutCabinet(c), view, at);
  canvas.dataset['cut'] = JSON.stringify([Math.round(mid.x), Math.round(mid.y)]);
  canvas.dataset['cutLook'] = editorCutLook(c);
}

/** Obrys vybraných dílců a dílce, na jehož varování v panelu míří myš (silněji). */
export function paintPickedBoards(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  id: string,
  kind: EditorViewKind,
) {
  ctx.strokeStyle = SELECT;
  const hot = hotBoardOf(id);
  for (const b of new Set([...pickedBoardsOf(id), ...(hot ? [hot] : [])])) {
    ctx.lineWidth = b === hot ? 4 : 2;
    const ring = boardRing(m, id, kind, b);
    if (!ring) continue;
    ctx.beginPath();
    ring.forEach((p, i) => {
      const q = v.toScreen(p);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.stroke();
  }
}

/** Kresba pohledu z jádra s kótami, výběrem a pomůckami; vrátí čísla kót pro klik. */
export function paintView(
  canvas: HTMLCanvasElement,
  s: Session,
  v: Viewport,
  id: string,
  kind: EditorViewKind,
  ui: Ui,
): DimLabel[] {
  const ctx = canvas.getContext('2d');
  const d = drawingOf(s.model, id, kind);
  const c = s.model.cabinets?.[id];
  if (!ctx || !d || !c) return [];
  canvas.dataset['primitives'] = String(d.primitives.length);
  const ratio = globalThis.devicePixelRatio || 1;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(0, 0, v.width, v.height);
  const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
  // Během tahu police / příčky bez kót (připomínka uživatele – police 3).
  const drag = boardDragOn();
  drawDrawing(r, drag ? { ...d, primitives: d.primitives.filter((p) => !p.source.dimensionId) } : d);
  const labels = drag ? [] : overlays(ctx, v, s, c, kind, ui);
  if (kind !== 'section') paintCutLine(canvas, r, s.model, c, kind, ui.cut);
  publishDims(canvas, labels);
  // Převod pro testy: lokální (0, 0) a (1000, 1000) skříně na plátně pohledu (kóty po dílcích už nejsou).
  canvas.dataset['local'] = JSON.stringify(localMarks(v, s.model, c, kind));
  paintEditorAids(ctx, v, s, c, kind, ui);
  paintPickedBoards(ctx, v, s.model, id, kind);
  return labels;
}

/** Kóty nad kresbou: kóty-políčka čela, automatické kóty (klik, výběr) a vlastní kóty. */
function overlays(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  ui: Ui,
): DimLabel[] {
  const labels =
    kind === 'front' ? paintFrontOverlay(ctx, v, s.model, c) : paintPlanDims(ctx, v, s.model, c, kind);
  if (kind !== 'plan') labels.push(...paintAutoDims(ctx, v, s.model, c, kind));
  dimStyle(ctx);
  labels.push(...paintUserDims(ctx, v, s.model, c, kind, ui.hover));
  labels.push(...paintLegDims(ctx, v, s.model, c, kind), ...paintTableLegDims(ctx, v, s.model, c, kind));
  paintDimLocks(ctx, c, labels);
  return labels;
}
