// Díly podlahy v půdorysu (dělení ploch D3, akceptační list D3-5): obrys každého dílu podlahy tenkou čarou
// perem pohledu místnosti (jako hranice dílů ve výkresu obkladu, `room-elevation/draw-regions.ts`). Pero,
// barva a viditelnost z funkce grafiky (základ 11); kategorie Místnosti i Úpravy povrchů musí být vidět.
import type { Primitive } from '../drawing/primitives.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Model } from '../model/types.ts';
import { roomFacts } from '../room/draw.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { roomSurfaces } from './surfaces.ts';

export function drawFloorParts(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'covering').visible) return [];
  return Object.values(model.rooms)
    .filter((r) => r.storeyId === view.storeyId && r.variant.kind === 'main' && r.coverings?.divisions?.floor)
    .flatMap(
      each(log, 'room', (r) => {
        const e = resolveGraphics(model.display, view, roomFacts(model, r)).effect;
        if (!e.visible) return [];
        const stroke = { pen: e.projectionPen, color: e.lineColor, lineType: e.lineType };
        // Podlaha leží v rovině půdorysu: u = x, v = y (covering/frame.ts, horizontalPlane).
        return roomSurfaces(model, r)
          .filter((s) => s.place === 'floor' && s.region)
          .flatMap((s) => s.polygons.flatMap((p) => [p.outer, ...p.holes]))
          .map((ring): Primitive => ({
            kind: 'line',
            points: ring,
            closed: true,
            stroke,
            source: { elementId: r.id, role: 'díl podlahy' },
          }));
      }),
    );
}
