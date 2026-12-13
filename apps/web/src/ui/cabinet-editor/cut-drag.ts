// Řez v půdorysu editoru skříně (připomínka uživatele 2026-12-11 / 3): čára řezu napříč skříní s šipkami
// směru pohledu; v půdorysu (velký pohled) jde tahem posunout s přichycením ke středu skříně a přihrádek.
// Při puštění příkaz cabinet.setEditorCut (Zpět), řez se hned překreslí.
import {
  cabinetBox,
  cabinetFrame,
  editorCutOf,
  snapEditorCut,
  toLocal,
  toPlan,
  type Cabinet,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';

/** Přesah čáry řezu před a za skříň (mm). */
const OVER = 250;
/** Tolerance zásahu čáry a přichycení (px). */
const HIT = 8;

function ends(m: Model, c: Cabinet, at: number): [Vec2, Vec2] {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  return [toPlan(f, k.x + at, k.y - OVER), toPlan(f, k.x + at, k.y + k.dy + OVER)];
}

/** Čára řezu (preview = poloha během tahu); vrátí střed čáry na plátně (pro testy). */
export function paintCut(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  preview: number | null,
) {
  const [a, b] = ends(m, c, preview ?? editorCutOf(c)).map((p) => v.toScreen(p)) as [Vec2, Vec2];
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = preview === null ? 1.5 : 2.5;
  ctx.setLineDash([10, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Je bod na plátně q u čáry řezu? */
export function cutHit(v: Viewport, m: Model, c: Cabinet, q: Vec2): boolean {
  const [a, b] = ends(m, c, editorCutOf(c)).map((p) => v.toScreen(p)) as [Vec2, Vec2];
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
