// Kam karta prvku nesmí (revize rozhraní R5): obdélník vybraných prvků v půdorysu
// i s jejich uzly, v px okna výkresu. Ve 3D a v řezu nebo bez výběru null.
import { allWallGeometry } from '@bim-light/core';
import { drawingPoints } from '../render/drawing-points.ts';
import { windowSection, windowSite } from '../session/section-windows.ts';
import type { Session } from '../session/session.ts';
import { is3DFocused } from '../view3d/state.ts';
import type { ScreenRect } from './keep-inside.ts';

/** Okraj kolem výběru (px): uzly konců a malá mezera, aby karta nelepila na stěnu. */
export const AVOID_PAD_PX = 12;

export function selectionAvoid(s: Session): ScreenRect | null {
  if (is3DFocused(s) || windowSection(s, s.active) || windowSite(s, s.active)) return null;
  const ids = new Set(s.selection.walls);
  const others = s.selection.ids().filter((id) => !ids.has(id));
  if (!ids.size && !others.length) return null;
  let r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const pts = others.length ? drawingPoints(s, new Set(others)) : [];
  if (ids.size)
    for (const [id, g] of allWallGeometry(s.model, s.storeyId, s.view.cutPlane))
      if (ids.has(id)) pts.push(...g.outline);
  for (const p of pts) {
    const q = s.viewport.toScreen(p);
    r = {
      x0: Math.min(r.x0, q.x),
      y0: Math.min(r.y0, q.y),
      x1: Math.max(r.x1, q.x),
      y1: Math.max(r.y1, q.y),
    };
  }
  if (!Number.isFinite(r.x0)) return null;
  const d = AVOID_PAD_PX;
  return { x0: r.x0 - d, y0: r.y0 - d, x1: r.x1 + d, y1: r.y1 + d };
}
