// Barva úprav povrchů v řezu a pohledu (H1c, připomínka uživatele 13. 12.: „v řezu chci vidět malby a barvy,
// nejen spárořez“): plochy úprav na lících stěn natočených k divákovi (malba, obklad, zóny) se z roviny plochy
// přenesou do výkresu a ořežou viditelnou částí stěny – otvory a bližší prvky je přeruší. Kreslí se nad výplní
// pohledu a pod šrafami a spárořezem. Barva přes funkci grafiky (`surfaceLook`, vrstva Úpravy povrchů: Skrytá
// schová, Šedá zešedí), vypíná ji i položka covering.wallFill.
import { coveringFacts, surfaceLook } from '../covering/color.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { sectionWallFaces, viewFace } from './covering-faces.ts';
import type { ProjItem } from './draw-fills.ts';
import type { SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { simplePieces } from './pieces.ts';
import { toView } from './surface-faces.ts';
import type { Section } from './types.ts';

function surfaceFill(
  model: Model,
  s: Section,
  f: SectionFrame,
  room: Room,
  x: CoveringSurface,
  clip: (polys: readonly PlanePolygon[]) => PlanePolygon[],
): Primitive[] {
  const type = x.typeId ? model.coveringTypes[x.typeId] : undefined;
  const face = viewFace(x.frame, f);
  if (!type || !face) return [];
  const g = resolveGraphics(model.display, s, coveringFacts(room, type));
  if (!g.itemState('covering.wallFill').visible) return [];
  const look = surfaceLook(model, room, type.id, s);
  if (!look.visible || !look.color) return [];
  const color = look.color;
  const at = (q: (typeof x.polygons)[number]['outer']) => q.map((p) => toView(face, p));
  const polys = x.polygons.map((p) => ({ outer: at(p.outer), holes: p.holes.map(at) }));
  return clip(polys)
    .flatMap(simplePieces)
    .map((ring) => ({
      kind: 'fill',
      polygon: ring,
      color,
      transparency: look.transparency,
      source: { elementId: room.id, role: 'barva úpravy' },
    }));
}

/** Barevné plochy úprav na lících stěn viditelných v řezu / pohledu. */
export function drawSectionCoveringFills(
  model: Model,
  s: Section,
  f: SectionFrame,
  items: readonly ProjItem[],
  cut: readonly CutItem[],
  log?: SkipLog,
): Primitive[] {
  if (!categoryState(model.display, s, 'covering').visible) return [];
  const w = sectionWallFaces(model, items, cut);
  if (!w) return [];
  return w.rooms.flatMap(
    each(log, 'room', (room) =>
      roomSurfaces(model, room)
        .filter((x) => x.place === 'wall' && x.typeId && w.has(x.wallId))
        .flatMap((x) => surfaceFill(model, s, f, room, x, (polys) => w.clip(x.wallId ?? '', polys))),
    ),
  );
}
