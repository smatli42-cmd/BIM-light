// Obrysy ploch přes zóny ve výkresu obkladu (krok C připomínek 2026-12-07): hrany obdélníku plochy perem
// pohledu místnosti (stejně jako hranice zón), přerušené v otvorech a pod plochami, které leží nad ní.
import { clipSegment } from '../covering/clip-line.ts';
import { difference, planePolygon, rect } from '../covering/polygon.ts';
import type { RegionSpan } from '../covering/regions.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { PanelCtx } from './draw-panel.ts';
import { strokeOf } from './look.ts';
import { panelRegions } from './panel-regions.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';

/** Obdélník rozsahu plochy v rovině panelu. */
export const spanRect = (r: { span: RegionSpan }): Vec2[] => rect(r.span.u0, r.span.v0, r.span.u1, r.span.v1);

/** Hrany ploch přes zóny panelu stěny. */
export function regionLines(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  const regions = panelRegions(c.room, p);
  if (!regions.length) return [];
  const { u0, v0, u1, v1 } = p.box;
  const st = strokeOf(c.look.room, c.look.room.projectionPen);
  return regions.flatMap((r, i) => {
    const cuts = [...p.openings.map((o) => o.outline), ...regions.slice(i + 1).map(spanRect)];
    const net = difference(planePolygon(rect(u0 - 1, v0 - 1, u1 + 1, v1 + 1)), cuts);
    const q = spanRect(r);
    return q
      .map((a, k) => [a, q[(k + 1) % q.length] as Vec2] as const)
      .flatMap(([a, b]) => clipSegment(net, a, b))
      .map((s): Primitive => ({
        kind: 'line',
        points: [toDrawing(p, s.a), toDrawing(p, s.b)],
        closed: false,
        stroke: st,
        source: { elementId: c.room.id, role: 'hranice plochy' },
      }));
  });
}
