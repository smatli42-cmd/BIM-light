// Vrstvy kresby podle voleb okna (koncepce rozhraní, část 2 G): trasování jiného podlaží, izolované popisy
// (model v polotónu), odhalené skryté prvky (purpurově). Jen zobrazení, model se nemění.
import {
  allWalls,
  traceDrawing,
  traceStoreyOf,
  workingViewOf,
  type Drawing,
  type Model,
  type TraceLook,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { TRACE_LOOK } from '../session/screen.ts';
import { drawDrawing, type RenderContext } from './primitives.ts';
import { drawWallOutlines, poly } from './overlay.ts';
import { hiddenLinesIn, showsHiddenLines } from '../session/hide-line.ts';
import { viewDrawing } from './drawings.ts';
import { editedIds } from '../session/groups.ts';

/** Šedé okolí při úpravě skupiny (maketa menu skupiny A): pero a výplně z theme.css, jako trasování. */
function editLook(): TraceLook {
  const css = typeof document === 'undefined' ? null : getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => css?.getPropertyValue(n).trim() || d;
  return { line: v('--edit-rest-pen', '#b4bac4'), fill: v('--edit-rest-fill', '#e9ebee') };
}

/** Režim Upravit skupinu: prvky mimo skupinu ztlumené (Revit Edit Group), plně šedé. */
export function drawEdited(r: RenderContext, d: Drawing, ids: ReadonlySet<string>) {
  const own = (p: Drawing['primitives'][number]) => !!p.source.elementId && ids.has(p.source.elementId);
  const rest = { ...d, primitives: d.primitives.filter((p) => !own(p)) };
  drawDrawing(r, traceDrawing(rest, editLook()));
  drawDrawing(r, { ...d, primitives: d.primitives.filter(own) });
}

export const REVEAL = '#b000c8';

/** Podlaží, které se trasuje (níž / výš podle úrovně, nebo zvolené), nebo null. */
export function traceStorey(s: Session): string | null {
  return traceStoreyOf(s.model, s.storeyId, s.screen.trace.ref);
}

/** Šedá kresba odkazového podlaží (jeho pracovní okno, měřítko aktivního okna; jádro trace/look.ts). */
export function drawTrace(r: RenderContext, s: Session, model: Model) {
  if (!s.screen.trace.on) return;
  const id = traceStorey(s);
  const v = id
    ? (workingViewOf(model, id) ?? Object.values(model.views).find((x) => x.storeyId === id))
    : null;
  if (!v) return;
  const d = viewDrawing(s, model, v.id);
  drawDrawing(r, traceDrawing({ ...d, scale: s.view.scale }, TRACE_LOOK[s.screen.trace.intensity]));
}

/** Kresba aktivního okna; při izolovaných popisech je model v polotónu, v režimu úprav skupiny okolí. */
export function drawMain(r: RenderContext, s: Session, d: Drawing) {
  const edited = editedIds(s);
  if (edited) return drawEdited(r, d, edited);
  if (!s.screen.isolate) return drawDrawing(r, d);
  const model = d.primitives.filter((p) => !p.source.dimensionId);
  r.ctx.save();
  r.ctx.globalAlpha = 0.3;
  drawDrawing(r, { ...d, primitives: model });
  r.ctx.restore();
  drawDrawing(r, { ...d, primitives: d.primitives.filter((p) => p.source.dimensionId) });
}

/** Skryté čáry výkresu purpurově a čárkovaně (nástroj Skrýt čáru, Odhalit, štítek okna) – půdorys i řez. */
export function drawHiddenLines(r: RenderContext, s: Session, viewId: string) {
  if (!showsHiddenLines(s, viewId)) return;
  r.ctx.save();
  r.ctx.setLineDash([6, 3]);
  r.ctx.strokeStyle = REVEAL;
  r.ctx.lineWidth = 2;
  for (const { line } of hiddenLinesIn(s, viewId))
    for (const part of line.parts) {
      poly(r.ctx, r.v, part.points, false);
      r.ctx.stroke();
    }
  r.ctx.restore();
}

/** Odhalit: stěny podlaží, které kresba skryla (vrstvou, pravidlem), purpurovým obrysem. */
export function drawRevealed(r: RenderContext, s: Session, model: Model, drawn: Drawing) {
  if (!s.screen.reveal) return;
  const shown = new Set(drawn.primitives.map((p) => p.source.elementId));
  const hidden = allWalls(model)
    .filter((w) => w.storeyId === s.storeyId && !shown.has(w.id))
    .map((w) => w.id);
  r.ctx.setLineDash([6, 3]);
  drawWallOutlines(r.ctx, s, hidden, REVEAL, 1.5, model);
  r.ctx.setLineDash([]);
}
