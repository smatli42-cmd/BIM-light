// Spárořez dlažby v půdorysu (prvky stavby 9): osy spár podlah místností jako tenké čáry. Pero, barva a
// viditelnost vždy z funkce grafiky (základ 11) – kategorie úprav povrchů (vrstva Desky), barva spáry typu
// je vlastní výchozí grafika (patro 1). Zapíná se ve stylu (`tileJoints`); výchozí jen u střední a jemné
// podrobnosti (styl Projekt), Studie spárořez nekreslí.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { FINISH_ITEM_KEY } from '../hatch/draw-items.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { finishJoint } from '../style/hatch-graphics.ts';
import { categoryState, detailOf, styleOfView } from '../view/effective.ts';
import { hatchLayerMode } from '../view/hatch-layers.ts';
import type { GraphicView, View } from '../view/types.ts';
import type { View3d } from '../view-3d/types.ts';
import { coveringFacts } from './color.ts';
import { roomTiling } from './tiles.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/** Kreslí pohled spárořez? Volba stylu, jinak podle podrobnosti pohledu (hrubá ne). */
export const showsTileJoints = (model: Model, view: GraphicView): boolean =>
  styleOfView(model.display, view).tileJoints ?? detailOf(model.display, view) !== 'coarse';

/** Kreslí 3D pohled spárořez? Volba pohledu (`view3d.setTileJoints`), jinak jako půdorys podle stylu. */
/** Kreslí 3D pohled spárořez? Volba pohledu (tlačítko Spáry), jinak styl; skrytý Šrafy › Spárořez vždy ne. */
export const showsTileJoints3d = (model: Model, view: View3d): boolean =>
  (view.tileJoints ?? showsTileJoints(model, view)) &&
  hatchLayerMode(model.display, view, 'finish')?.mode !== 'hidden';

export function drawTileJoints(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!showsTileJoints(model, view)) return [];
  if (!categoryState(model.display, view, 'covering').visible) return [];
  return Object.values(model.rooms)
    .filter((r) => r.storeyId === view.storeyId && r.variant.kind === 'main')
    .flatMap(
      each(log, 'room', (r) =>
        roomTiling(model, r)
          .filter((t) => t.surface.place === 'floor')
          .flatMap((t): Primitive[] => {
            const facts = { ...coveringFacts(r, t.type), ownDefault: { lineColor: t.tile.jointColor } };
            const g = resolveGraphics(model.display, view, facts);
            // Vrstva Úpravy povrchů a položka hatch.finish (H1c, připomínka 13. 12.) skryjí / zešední spáry.
            const e = g.effect.visible ? finishJoint(g.effect, g.itemState(FINISH_ITEM_KEY)) : null;
            if (!e) return [];
            const stroke = { pen: e.layerPen, color: e.lineColor, lineType: e.lineType };
            // Podlaha leží v rovině půdorysu: u = x, v = y (covering/frame.ts, horizontalPlane).
            return t.layout.joints.map((s) => ({
              kind: 'line',
              points: [s.a, s.b],
              closed: false,
              stroke,
              source: { elementId: r.id, role: 'spárořez' },
            }));
          }),
      ),
    );
}
