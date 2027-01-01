// „Proč“ grafiky (fronta Z1-4): prvek může skrýt i vrstva stromu nebo skupina anotací, o kterých funkce
// grafiky neví – generátory kresby je řeší samy (view/effective.ts). Tady se jejich důvod doplní do dotazu.
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import type { ModelItem } from '../rules/items.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { layerForSubject } from '../style/layer-tree.ts';
import { LEVEL_NAMES, type Reason } from '../style/reason.ts';
import { layerState, treeLayerState } from '../view/effective.ts';
import { itemSubject } from '../view/item-layer.ts';
import { isHiddenBySet, isHiddenInView, viewShows } from '../view/hidden.ts';
import { tempShows } from '../view/temporary.ts';
import type { GraphicView } from '../view/types.ts';

/** Důvod skrytí vrstvou, nebo null (vrstva i skupina anotací jsou vidět). */
export function hiddenByLayer(
  m: Model,
  view: GraphicView,
  it: ModelItem,
  facts: ElementFacts,
): Reason | null {
  const layer = layerForSubject(m.display, facts.layer ?? itemSubject(m, it));
  const group = rulesFor(it.kind).annotation
    ? (it.record as { annotationLayerId?: string }).annotationLayerId
    : undefined;
  const id =
    layer && !treeLayerState(m.display, view, layer.id).visible
      ? layer.id
      : group && !layerState(m.display, view, group).visible
        ? group
        : null;
  if (!id) return null;
  const local = view.local.layerStates?.[id] !== undefined;
  const level = local ? 4 : 2;
  const by = local ? `úpravou pohledu ${view.name}` : `sadou ${m.display.styles[view.styleId]?.name ?? '?'}`;
  const name = m.display.layers[id]?.name ?? '?';
  return { level, levelName: LEVEL_NAMES[level], source: `vrstva ${name} – skryto ${by}` };
}

/** Důvod skrytí přímo v pohledu (Skrýt v pohledu, dočasné skrytí, izolace, výkres kusu), nebo null. */
export function hiddenInView(m: Model, view: GraphicView, id: string): Reason | null {
  if (viewShows(m, view, id)) return null;
  const why = isHiddenInView(m, view.hiddenElements, id)
    ? 'prvek je skrytý v pohledu'
    : isHiddenBySet(m, view, id)
      ? `prvek skrývá sada ${m.display.styles[view.styleId]?.name ?? '?'}`
      : !tempShows(m, view.temporary, id)
        ? view.temporary?.mode === 'isolate'
          ? 'dočasně jsou vidět jen vybrané prvky'
          : 'prvek je dočasně skrytý'
        : view.piece
          ? 'pohled ukazuje jen kus nábytku'
          : 'prvek je vyloučený ze skupiny';
  return { level: 6, levelName: LEVEL_NAMES[6], source: `${why} (${view.name})` };
}
