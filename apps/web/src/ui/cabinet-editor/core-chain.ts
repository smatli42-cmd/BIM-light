// Řetěz údajů pod čelem, které kreslí jádro (lamely, profily, stůl): světlé šířky přihrádek jako u velké kresby
// podle makety, u stolu přesah desky a nohy. Jen údaj, číslo klikací není (výkres kusu 27. 12. 2026 / 2 a 3).
import {
  EDITOR_CHAIN_ROW,
  editorTableChain,
  frontViewMap,
  type Cabinet,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { uiPx } from '../../session/ui-scale.ts';
import { columnSpans } from './view-shapes.ts';

type Span = readonly [Vec2, Vec2];

/** Úseky řetězu v souřadnicích pohledu na čelo. */
export function frontChain(m: Model, c: Cabinet): readonly Span[] {
  if (!c.corpus) return editorTableChain(m, c);
  const map = frontViewMap(m, c);
  const y = map(0, 0).y - EDITOR_CHAIN_ROW;
  return columnSpans(c).map(([a, b]) => [
    { x: map(a, 0).x, y },
    { x: map(b, 0).x, y },
  ]);
}

/** Nakreslí řetěz; číslo širší než úsek jde střídavě pod čáru, aby se s vedlejším nekrylo. */
export function paintFrontChain(ctx: CanvasRenderingContext2D, v: Viewport, m: Model, c: Cabinet) {
  let under = false;
  for (const [p, q] of frontChain(m, c)) {
    const [a, b] = [v.toScreen(p), v.toScreen(q)];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    for (const e of [a, b]) {
      ctx.moveTo(e.x - 4, e.y + 4);
      ctx.lineTo(e.x + 4, e.y - 4);
    }
    ctx.stroke();
    const text = String(Math.round(Math.abs(q.x - p.x)));
    const tight = ctx.measureText(text).width + 4 > Math.abs(b.x - a.x);
    under = tight && !under;
    ctx.fillText(text, (a.x + b.x) / 2, a.y + (under ? uiPx(16) : -3));
  }
}
