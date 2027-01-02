// Spárořez obkladu v řezu a pohledu (H1c, připomínka uživatele 13. 12.: „v pohledu uvnitř domu není
// spárořez vidět“): spáry obkládaných líců stěn natočených k divákovi se z roviny plochy (u, v) přenesou do
// výkresu a ořežou viditelnou částí stěny (bez řezaných a bližších prvků – jako povrchové šrafy). Pero, barva
// a viditelnost přes funkci grafiky (fakta úpravy, barva spáry typu jako vlastní výchozí grafika, položka
// hatch.finish a vrstva Šrafy › Spárořez). Kreslí se jako v půdorysu, jen když styl spárořez ukazuje.
import { clipSegment } from '../covering/clip-line.ts';
import { coveringFacts } from '../covering/color.ts';
import { showsTileJoints } from '../covering/draw-joints.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { roomTiling, type SurfaceTiling } from '../covering/tiles.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { FINISH_ITEM_KEY } from '../hatch/draw-items.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { finishJoint } from '../style/hatch-graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { ProjItem } from './draw-fills.ts';
import type { SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { sectionWallFaces, viewFace } from './covering-faces.ts';
import { toView } from './surface-faces.ts';
import type { Section } from './types.ts';

function tilingJoints(
  model: Model,
  s: Section,
  f: SectionFrame,
  room: Room,
  t: SurfaceTiling,
  seenOf: () => PlanePolygon[],
) {
  const face = viewFace(t.surface.frame, f);
  // Viditelná část stěny je drahá: jen pro líc, který je k divákovi.
  const seen = face ? seenOf() : [];
  if (!face || seen.length === 0) return [];
  const g = resolveGraphics(model.display, s, {
    ...coveringFacts(room, t.type),
    ownDefault: { lineColor: t.tile.jointColor },
  });
  const e = g.effect.visible ? finishJoint(g.effect, g.itemState(FINISH_ITEM_KEY)) : null;
  if (!e) return [];
  const stroke = { pen: e.layerPen, color: e.lineColor, lineType: e.lineType };
  return t.layout.joints.flatMap((j) =>
    clipSegment(seen, toView(face, j.a), toView(face, j.b)).map((c): Primitive => ({
      kind: 'line',
      points: [c.a, c.b],
      closed: false,
      stroke,
      source: { elementId: room.id, role: 'spárořez' },
    })),
  );
}

/** Spárořez obkládaných líců stěn viditelných v řezu / pohledu. */
export function drawSectionCoveringJoints(
  model: Model,
  s: Section,
  f: SectionFrame,
  items: readonly ProjItem[],
  cut: readonly CutItem[],
  log?: SkipLog,
): Primitive[] {
  if (!showsTileJoints(model, s) || !categoryState(model.display, s, 'covering').visible) return [];
  const w = sectionWallFaces(model, items, cut);
  if (!w) return [];
  return w.rooms.flatMap(
    each(log, 'room', (room) =>
      roomTiling(model, room)
        .filter((t) => t.surface.place === 'wall' && w.has(t.surface.wallId))
        .flatMap((t) => tilingJoints(model, s, f, room, t, () => w.seen(t.surface.wallId ?? ''))),
    ),
  );
}
