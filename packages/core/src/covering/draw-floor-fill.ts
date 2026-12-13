// Barva úpravy podlahy v půdorysu (H1c, připomínka uživatele 13. 12.; Archicad Cover fill, Revit barva
// materiálu): plná výplň plochy podlahy místnosti barvou úpravy pod vším ostatním. Položka covering.floorFill
// je ve výchozích stylech vypnutá; barvu i viditelnost dává funkce grafiky (`surfaceLook`, vrstva Úpravy
// povrchů: Skrytá schová, Šedá zešedí).
import type { Primitive } from '../drawing/primitives.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Model } from '../model/types.ts';
import { simplePieces } from '../section/pieces.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { coveringFacts, surfaceLook } from './color.ts';
import { roomSurfaces } from './surfaces.ts';

export function drawFloorFills(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'covering').visible) return [];
  return Object.values(model.rooms)
    .filter((r) => r.storeyId === view.storeyId && r.variant.kind === 'main')
    .flatMap(
      each(log, 'room', (r) =>
        roomSurfaces(model, r)
          .filter((s) => s.place === 'floor')
          .flatMap((s): Primitive[] => {
            const type = s.typeId ? model.coveringTypes[s.typeId] : undefined;
            if (!type) return [];
            const g = resolveGraphics(model.display, view, coveringFacts(r, type));
            if (!g.itemState('covering.floorFill').visible) return [];
            const look = surfaceLook(model, r, type.id, view);
            if (!look.visible || !look.color) return [];
            const color = look.color;
            // Podlaha leží v rovině půdorysu: u = x, v = y (covering/frame.ts, horizontalPlane).
            return s.polygons.flatMap(simplePieces).map((polygon) => ({
              kind: 'fill',
              polygon,
              color,
              transparency: look.transparency,
              source: { elementId: r.id, role: 'barva úpravy' },
            }));
          }),
      ),
    );
}
