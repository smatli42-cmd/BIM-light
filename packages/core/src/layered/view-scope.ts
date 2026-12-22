// Rychlé přepínače pohledu (koncepce rozhraní 2 G): Konstrukční zobrazení a Průchozí materiál nastaví položky
// stěn, desek a střech najednou jako místní úpravu pohledu nebo řezu (příkaz display.setItems). Hodnota shodná se
// stylem se neukládá – pohled dál sleduje styl. Stejné úpravy položek posílá AI.
import type { DisplaySettings } from '../style/types.ts';
import { styleItemSpec, viewItemSpec } from '../style/items/view-items.ts';
import type { ItemPatches } from '../style/items/store.ts';
import type { GraphicView } from '../view/types.ts';
import { LAYERED_KINDS, type LayerScope } from './scope.ts';

/** Rozsah skladby pohledu; null = stěny, desky a střechy ho mají různý. */
export function viewLayerScope(display: DisplaySettings, view: GraphicView): LayerScope | null {
  const all = LAYERED_KINDS.map((k) => viewItemSpec(display, view, `${k}.composition`).options.scope?.value);
  return all.every((x) => x === all[0]) ? ((all[0] as LayerScope | undefined) ?? 'all') : null;
}

/** Průchozí materiál: žádný druh nemá dělicí čáru stejného materiálu. */
export const viewMergesMaterials = (display: DisplaySettings, view: GraphicView): boolean =>
  LAYERED_KINDS.every((k) => !viewItemSpec(display, view, `${k}.seam`).visible.value);

/** Úprava položek pohledu pro konstrukční zobrazení (display.setItems { viewId, items }). */
export function layerScopeItems(display: DisplaySettings, view: GraphicView, scope: LayerScope): ItemPatches {
  const style = display.styles[view.styleId];
  return Object.fromEntries(
    LAYERED_KINDS.map((k) => {
      const key = `${k}.composition`;
      const own = style && styleItemSpec(display, style, key).options.scope?.value === scope ? null : scope;
      return [key, { options: { scope: own } }];
    }),
  );
}

/** Úprava položek pohledu pro průchozí materiál (false = dělicí čáry stejného materiálu vidět). */
export function mergeMaterialItems(display: DisplaySettings, view: GraphicView, merge: boolean): ItemPatches {
  const style = display.styles[view.styleId];
  return Object.fromEntries(
    LAYERED_KINDS.map((k) => {
      const key = `${k}.seam`;
      const same = style && styleItemSpec(display, style, key).visible.value === !merge;
      return [key, { visible: same ? null : !merge }];
    }),
  );
}
