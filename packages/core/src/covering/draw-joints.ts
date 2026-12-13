// Spárořez dlažby v půdorysu (prvky stavby 9): osy spár podlah místností jako tenké čáry. Pero, barva a
// viditelnost vždy z funkce grafiky (základ 11) – kategorie úprav povrchů (vrstva Desky), barva spáry typu
// je vlastní výchozí grafika (patro 1). Jediný vypínač je vrstva Šrafy › Spárořez (pokyn uživatele 13. 12.:
// „Normální = vidím“); Studie ji má ve své výchozí kombinaci skrytou (style/presets/joint-layers.ts).
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { FINISH_ITEM_KEY } from '../hatch/draw-items.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { finishJoint } from '../style/hatch-graphics.ts';
import { categoryState } from '../view/effective.ts';
import { hatchShown } from '../view/hatch-layers.ts';
import type { GraphicView, View } from '../view/types.ts';
import type { View3d } from '../view-3d/types.ts';
import { coveringFacts } from './color.ts';
import { roomTiling } from './tiles.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/**
 * Kreslí pohled spárořez? Podle vrstvy Šrafy › Spárořez (Skrytá = ne; styl dává jen výchozí stav kombinace).
 * Hrubá podrobnost zvolená přímo v okně (`local.detail`, základ 5) spáry vypne – je vidět v jeho nastavení.
 */
export const showsTileJoints = (model: Model, view: GraphicView): boolean =>
  view.local.detail !== 'coarse' && hatchShown(model.display, view, 'finish');

/** Kreslí 3D pohled spárořez? Stejně jako půdorys: vrstva Šrafy › Spárořez (tlačítko Spáry je její zkratka). */
export const showsTileJoints3d = (model: Model, view: View3d): boolean => showsTileJoints(model, view);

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
