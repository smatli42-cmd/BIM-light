// Vykreslení řezu / pohledu do plátna pracovního okna: kresba z jádra (drawSection) přes stejné vykreslení
// primitiv jako půdorys, zvýraznění výběru a prvku pod kurzorem, modré úrovně podlaží a náhled nástroje plochy
// (interaction/section/surface.ts).
import { draftGrips, sameData, type Drawing, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { stackedFocus } from '../../session/ceiling-view.ts';
import { facadeLit } from '../../session/facade-lit.ts';
import { drawsInSection, type SectionSurface } from '../../interaction/section/surface.ts';
import type { SectionOverlay } from '../../interaction/section/prims.ts';
import { storeyLevels } from '../../interaction/section/select/storey-level.ts';
import { drawHotSideSection } from '../../render/box-side.ts';
import { drawEditPreview } from '../../render/draft-edit-overlay.ts';
import { sectionDrawing } from '../../render/drawings.ts';
import { CUT_ARROW, drawMarked } from '../../render/highlight.ts';
import { AUX, drawGrips, drawMarks, drawPointerMarks, SELECT } from '../../render/overlay.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing, drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import { drawEdited } from '../../render/screen-layers.ts';
import { paintLevel } from '../../render/storey-level.ts';
import { hotSide } from '../../session/box-side.ts';
import { editedIds } from '../../session/groups.ts';
import { hoveredShapes } from '../../session/footing-detail.ts';
import { showsHiddenLines } from '../../session/hide-line.ts';
import type { Session } from '../../session/session.ts';
import { drawHiddenLines } from '../../render/screen-layers.ts';

/** Co potřebuje vykreslení: sezení, výřez, plocha interakce a jestli se výkres právě posouvá. */
export interface SectionPaintCtx {
  readonly canvas: HTMLCanvasElement;
  readonly s: Session;
  readonly v: Viewport;
  /** Okno, ve kterém řez je: ve spodním z Dvou oken se ukáže jen podhled se stropem. */
  readonly index: number;
  readonly surface: SectionSurface;
  readonly panning: () => boolean;
}

/** Počty prvků kresby pro prohlížečové testy. */
function count(canvas: HTMLCanvasElement, d: Drawing) {
  canvas.dataset['primitives'] = String(d.primitives.length);
  canvas.dataset['hatches'] = String(d.primitives.filter((p) => p.kind === 'hatch').length);
}

/** Výběr a předzvýraznění jako v půdorysu: čáry vybraných prvků barvou výběru, prvek pod kurzorem světle. */
function drawHighlight(r: RenderContext, c: SectionPaintCtx, d: Drawing, o: SectionOverlay) {
  const hover = new Set([...facadeLit(c.s), ...(c.surface.cursor.inside ? (o.hover ?? []) : [])]);
  const chosen = new Set(o.selected ?? []);
  for (const p of d.primitives) {
    const id = p.source.dimensionId ?? p.source.elementId;
    const arrow = p.kind === 'fill' && p.source.role === CUT_ARROW;
    if (!id || (p.kind !== 'line' && p.kind !== 'text' && !arrow)) continue;
    if (c.s.selection.has(id) || chosen.has(id)) drawMarked(r, p, 'select');
    else if (hover.has(id)) drawMarked(r, p, 'hover');
  }
}

/** Vybraná 2D kresba řezu s úchyty; při tažení úchytu v nové poloze. */
function drawSelectedDrafts(r: RenderContext, c: SectionPaintCtx, o: SectionOverlay) {
  const { drafts, tool } = c.surface;
  const m = o.draftModel ?? c.s.model;
  const sel = drafts.selected(m);
  for (const d of sel) for (const p of drafts.prims(m, d)) drawMarked(r, p, 'select');
  if (tool.id !== 'select') return;
  const at = (q: Vec2) => ({ end: 'vertex' as const, at: c.v.toScreen(q) });
  drawGrips(
    r.ctx,
    sel.flatMap((d) => draftGrips(d).map(at)),
  );
}

/** Vrstva základu zvýrazněná s řádkem info boxu (maketa R1). */
function drawLayer(r: RenderContext, c: SectionPaintCtx, sectionId: string) {
  const shapes = hoveredShapes(c.s, sectionId);
  if (!shapes.length) return;
  const { ctx } = r;
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2;
  for (const x of shapes) {
    ctx.beginPath();
    for (const ring of [x.outer, ...x.holes]) {
      ring.map((q) => c.v.toScreen(q)).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
    }
    ctx.globalAlpha = 0.22;
    ctx.fill('evenodd');
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTool(r: RenderContext, c: SectionPaintCtx, o: SectionOverlay) {
  const { surface, v } = c;
  // Modré úrovně podlaží jsou vidět vždy; tažená silněji a v nové poloze.
  for (const l of storeyLevels(surface.space)) {
    const dragged = o.level?.storeyId === l.storeyId ? o.level : null;
    paintLevel(r.ctx, v, dragged ?? l, !!dragged);
  }
  drawSelectedDrafts(r, c, o);
  for (const p of o.prims ?? []) drawPrimitive(r, p, AUX);
  drawEditPreview(
    r,
    surface.drafts.edit,
    (q) => v.toScreen(q),
    (d) => surface.drafts.prims(c.s.model, d),
  );
  drawMarks(r.ctx, v, o);
  drawPointerMarks(r.ctx, v, o);
  // Popis přichycení pro prohlížečové testy (značka se kreslí do plátna).
  c.canvas.dataset['snap'] = o.snap?.label ?? '';
}

/**
 * Všechno, co vstupuje do vykreslení neaktivního okna řezu (K3-1). null = kreslit vždy: aktivní okno a rozdělaná
 * operace, jejíž náhled se jednoduše porovnat nedá.
 */
function passiveSignature(c: SectionPaintCtx, id: string, o: SectionOverlay): readonly unknown[] | null {
  const { s, v, surface } = c;
  const busy = o.previewModel || o.draftModel || surface.drafts.edit.preview() || c.panning();
  if (s.active === c.index || busy) return null;
  const edited = editedIds(s);
  return [
    ...[s.model, sectionDrawing(s, s.model, id), s.selection.version, surface.tool, surface.cursor.inside],
    ...[v.s, v.ox, v.oy, v.width, v.height],
    ...[s.paper, s.screen.trueWeight, showsHiddenLines(s, id), globalThis.devicePixelRatio || 1],
    { o, edited: edited && [...edited], layer: hoveredShapes(s, id), side: hotSide(s) },
  ];
}

/** Beze změny? Model a kresba totožností, náhled nástroje (sestavuje se pokaždé znovu) obsahem. */
const unchanged = (a: readonly unknown[], b: readonly unknown[]) =>
  a.every((x, i) => x === b[i] || (i === a.length - 1 && sameData(x, b[i])));

/**
 * Vykreslí řez do plátna; při prvním kreslení přiblíží na celou kresbu. `force` = false: neaktivní okno se kreslí,
 * jen když se změnilo něco, co do něj vstupuje (oznámení „stav“ se ho většinou netýká).
 */
export function sectionPainter(c: SectionPaintCtx, ctx: CanvasRenderingContext2D, id: string) {
  const { canvas, s, v, surface } = c;
  let fitted = false;
  let counted: Drawing | null = null;
  let last: readonly unknown[] | null = null;
  return (force = true) => {
    if (!s.model.sections[id]) return;
    if (!fitted) {
      const b = stackedFocus(s, c.index, id);
      if (b) v.zoomToBox(b.x0, b.y0, b.x1, b.y1, 6);
      else surface.zoomTo(false);
    }
    fitted = true;
    const o = surface.tool.overlay();
    const now = passiveSignature(c, id, o);
    if (!force && last && now && unchanged(now, last)) return;
    last = now;
    // Náhled přesunu / kopie: kresba řezu z modelu po zkušebním příkazu.
    const d = sectionDrawing(s, o.previewModel ?? s.model, id);
    // Kreslicí nástroj v řezu = kříž, výběr = šipka (jako v půdorysu), posun výkresu = ručička.
    canvas.style.cursor = c.panning() ? 'grabbing' : drawsInSection(s.tool.id) ? 'crosshair' : 'default';
    if (counted !== d) count(canvas, (counted = d));
    // Převod mm výkresu → px plátna pro prohlížečové testy.
    canvas.dataset['view'] = JSON.stringify({ s: v.s, ox: v.ox, oy: v.oy });
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    // Skutečná tloušťka čar vypnutá = vlasové čáry i tady (ED2, návrh Editor 2D -2, 4.6).
    const r: RenderContext = {
      ctx,
      v,
      pens: s.model.display.penTable,
      scale: d.scale,
      paper: s.paper,
      hairline: !s.screen.trueWeight,
    };
    // Režim Upravit skupinu: prvky mimo skupinu ztlumené i v řezu (skupiny-rozbor 10).
    const edited = editedIds(s);
    if (edited) drawEdited(r, d, edited);
    else drawDrawing(r, d);
    drawHiddenLines(r, s, id);
    drawHighlight(r, c, d, o);
    drawLayer(r, c, id);
    drawHotSideSection(ctx, v, s, id);
    drawTool(r, c, o);
  };
}
