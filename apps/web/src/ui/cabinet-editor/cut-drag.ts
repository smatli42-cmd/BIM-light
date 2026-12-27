// Řez v půdorysu a v čele editoru skříně (připomínky uživatele 2026-12-11 / 3 a 2026-12-27): značka jako na výkrese
// s šipkami ve směru pohledu; v půdorysu (velký pohled) jde čára tahem posunout s přichycením ke středu skříně a přihrádek.
// Při puštění příkaz cabinet.setEditorCut (Zpět), řez se hned překreslí.
import {
  cabinetBox,
  cabinetFrame,
  editorCutLine,
  editorCutMark,
  editorCutOf,
  snapEditorCut,
  toLocal,
  type Cabinet,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';
import { drawPrimitive, PX_PER_PAPER_MM, type RenderContext } from '../../render/primitives.ts';
import { ptPx } from './local-viewport.ts';

/** Pohledy, ve kterých je řez vidět jako čára. */
export type CutView = 'front' | 'plan';

/** Přesah čáry řezu za skříň (body obrázku): dole až za kóty, nahoře před okraj plátna. */
const OVER = { before: 64, after: 16 };
/** Tolerance zásahu čáry a přichycení (px). */
const HIT = 8;

const over = (v: Viewport) => {
  const u = ptPx() / v.s;
  return { before: OVER.before * u, after: OVER.after * u };
};

const ends = (v: Viewport, m: Model, c: Cabinet, view: CutView, at?: number) =>
  editorCutLine(m, c, view, { ...over(v), ...(at !== undefined && { at }) }).map((p) => v.toScreen(p)) as [
    Vec2,
    Vec2,
  ];

/** Značka řezu jako na výkrese, stejně velká při každém přiblížení (preview = poloha během tahu). */
export function paintCut(r: RenderContext, m: Model, c: Cabinet, view: CutView, preview: number | null) {
  const at = preview ?? editorCutOf(c);
  const scale = PX_PER_PAPER_MM / r.v.s;
  const mark = editorCutMark(m, c, view, { ...over(r.v), scale, at });
  for (const p of mark)
    drawPrimitive({ ...r, scale }, p.kind === 'fill' ? { ...p, color: SELECT } : p, SELECT);
  const [a, b] = ends(r.v, m, c, view, at);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Je bod na plátně q u čáry řezu? */
export function cutHit(v: Viewport, m: Model, c: Cabinet, q: Vec2): boolean {
  const [a, b] = ends(v, m, c, 'plan');
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / len2));
  return Math.hypot(a.x + t * dx - q.x, a.y + t * dy - q.y) <= HIT;
}

/** Poloha řezu pro bod na plátně q (od levého boku), přichycená (free = bez přichycení), uvnitř šířky. */
export function cutAt(v: Viewport, m: Model, c: Cabinet, q: Vec2, free = false): number {
  const k = cabinetBox(c);
  const x = toLocal(cabinetFrame(m, c), v.toWorld(q)).x - k.x;
  const at = free ? Math.round(x) : snapEditorCut(c, x, HIT / v.s);
  return Math.min(Math.max(at, 1), k.dx - 1);
}
