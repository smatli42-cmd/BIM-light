// Hranice dílů dělení ploch ve výkresu obkladu (návrh dělení ploch 3.7): kreslí se jen hranice mezi různými
// díly a mezi dílem a zónou, perem pohledu místnosti (stejně jako hranice zón), přerušené v otvorech; čára
// uvnitř sloučeného dílu se nekreslí.
import { clipSegment } from '../covering/clip-line.ts';
import { tileRing } from '../division/cells.ts';
import { difference, planePolygon, rect } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { PanelCtx } from './draw-panel.ts';
import { strokeOf } from './look.ts';
import { panelBoundaries, panelParts } from './panel-parts.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';

/** Políčka dílů panelu jako obrysy (výřez hranic zón uvnitř dílů). */
export const partRings = (c: PanelCtx, p: RoomElevationPanel): Vec2[][] =>
  panelParts(c.room, p).flatMap((x) => x.rects.map((r) => [...tileRing(r)]));

/** Hranice dílů panelu stěny. */
export function regionLines(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  const bs = panelBoundaries(c.room, p);
  if (!bs.length) return [];
  const { u0, v0, u1, v1 } = p.box;
  const st = strokeOf(c.look.room, c.look.room.projectionPen);
  const net = difference(
    planePolygon(rect(u0 - 1, v0 - 1, u1 + 1, v1 + 1)),
    p.openings.map((o) => o.outline),
  );
  return bs
    .flatMap((b) => clipSegment(net, b.p, b.q))
    .map((s): Primitive => ({
      kind: 'line',
      points: [toDrawing(p, s.a), toDrawing(p, s.b)],
      closed: false,
      stroke: st,
      source: { elementId: c.room.id, role: 'hranice plochy' },
    }));
}
