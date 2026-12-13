// Účinné nastavení pohledu = styl + místní úpravy (základ 26; rozhodnutí 4: úprava je označená a jde vrátit).
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import type { Model } from '../model/types.ts';
import type { Detail, DisplaySettings, Layer, LayerCombination, LayerState, Style } from '../style/types.ts';
import { bothStates, layerForSubject, pathState, type LayerSubject } from '../style/layer-tree.ts';
import type { GraphicView, View } from './types.ts';

export function styleOfView(display: DisplaySettings, view: GraphicView): Style {
  const style = display.styles[view.styleId];
  if (!style) throw new Error(`Pohled ${view.name} má neznámý styl`);
  return style;
}

/** Kombinace vrstev pohledu: vybraná v pohledu (H1b), jinak výchozí kombinace stylu. */
export function layerCombinationOf(
  display: DisplaySettings,
  view: GraphicView,
): LayerCombination | undefined {
  const own = view.layerCombinationId ? display.layerCombinations[view.layerCombinationId] : undefined;
  return own ?? display.layerCombinations[display.styles[view.styleId]?.layerCombinationId ?? ''];
}

/** Stav vrstvy v kombinaci pohledu (bez místní úpravy); chybí = viditelná. */
export const comboLayerState = (display: DisplaySettings, view: GraphicView, layerId: Id): LayerState =>
  layerCombinationOf(display, view)?.states[layerId] ?? { visible: true, locked: false };

/** Stav vrstvy v pohledu: místní úprava, jinak kombinace vrstev pohledu (stylu), jinak viditelná. */
export function layerState(display: DisplaySettings, view: GraphicView, layerId: Id): LayerState {
  return view.local.layerStates?.[layerId] ?? comboLayerState(display, view, layerId);
}

/** Filtr rekonstrukce pohledu „Vše“ výslovně – i když má styl výchozí fázi (návrh šablon a pohledů 2.1). */
export const PHASE_ALL = 'all';

/** Účinný filtr rekonstrukce: pohled, jinak výchozí fáze stylu; null = vše. */
export function phaseFilterOf(display: DisplaySettings, view: GraphicView): Id | null {
  if (view.phaseFilterId === PHASE_ALL) return null;
  return view.phaseFilterId ?? display.styles[view.styleId]?.phaseFilterId ?? null;
}

export const detailOf = (display: DisplaySettings, view: GraphicView): Detail =>
  view.local.detail ?? styleOfView(display, view).detail;

/**
 * Vlastní podrobnost kategorie ve stylu (Revit Viditelnost/grafika › Úroveň detailu u kategorie): přebije
 * podrobnost pohledu jen u té kategorie; chybí = undefined (kreslí se podrobností pohledu).
 */
export const categoryDetailOf = (
  display: DisplaySettings,
  view: GraphicView,
  category: Category,
): Detail | undefined => styleOfView(display, view).categoryDetail?.[category];

/** Nejužší modelová vrstva, do které kategorie spadá (vrstvy se prvkům nepřiřazují ručně). */
export function layerForCategory(display: DisplaySettings, category: Category): Layer | undefined {
  return layerForSubject(display, { category });
}

/** Stav vrstvy po cestě stromu (vrstva i všichni rodiči, navrh-hladiny-kategorie 4.1). */
export function treeLayerState(display: DisplaySettings, view: GraphicView, layerId: Id): LayerState {
  return pathState(display, layerId, (id) => layerState(display, view, id));
}

/** Stav prvku podle stromu vrstev; prvek bez vrstvy je viditelný a odemčený. */
export function subjectState(display: DisplaySettings, view: GraphicView, subject: LayerSubject): LayerState {
  const layer = layerForSubject(display, subject);
  return layer ? treeLayerState(display, view, layer.id) : { visible: true, locked: false };
}

/** Stav vrstvy kategorie (nejužší podkategorie po cestě stromu). */
export function categoryState(display: DisplaySettings, view: GraphicView, category: Category): LayerState {
  return subjectState(display, view, { category });
}

/** Anotace: vidět, když je vidět její kategorie (Anotace › …) i její skupina anotací (4.4). */
export function annotationState(
  display: DisplaySettings,
  view: GraphicView,
  subject: LayerSubject,
  groupId: Id,
): LayerState {
  return bothStates(subjectState(display, view, subject), layerState(display, view, groupId));
}

/** Má pohled místní úpravy oproti stylu? („styl (upraveno)“) */
export function isViewModified(view: GraphicView): boolean {
  const l = view.local;
  return (
    Object.keys(l.layerStates ?? {}).length > 0 ||
    l.detail !== undefined ||
    l.overrideCombinationId !== undefined ||
    Object.keys(l.categoryGraphics ?? {}).length > 0 ||
    Object.keys(l.items ?? {}).length > 0 ||
    (l.ruleIds?.length ?? 0) > 0
  );
}

/** Aktivní skupina anotací pohledu (nová kóta jde do ní). */
export function activeAnnotationLayer(model: Model, view: View): Id {
  return view.activeAnnotationLayerId ?? styleOfView(model.display, view).defaultAnnotationLayerId;
}
