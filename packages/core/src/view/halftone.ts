// Šedá ze stavu vrstvy (etapa H1b, Revit V/G › Halftone): která vrstva po cestě stromu (nebo skupina
// anotací) prvek zešedla a odkud ten stav je – kombinace vrstev stylu, nebo místní úprava pohledu. Funkce
// grafiky z toho udělá patro přepisu s „proč“.
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import { ANNOTATION_KINDS } from '../rules/kinds-annot.ts';
import { layerForSubject, layerPath, type LayerSubject } from '../style/layer-tree.ts';
import type { DisplaySettings, Layer } from '../style/types.ts';
import { layerState } from './effective.ts';
import type { GraphicView } from './types.ts';

export interface HalftoneOrigin {
  readonly layer: Layer;
  /** true = šedá z místní úpravy pohledu, false = z kombinace vrstev stylu. */
  readonly local: boolean;
}

const firstKindOf = new Map<Category, string>();
for (const [kind, rules] of Object.entries(ANNOTATION_KINDS))
  if (!firstKindOf.has(rules.category)) firstKindOf.set(rules.category, kind);

/**
 * Předmět stromu z kategorie, když ho fakta prvku neuvedou: anotace dostane první druh z registru se
 * stejnou kategorií (kóta → Kóty, popiska → Popisky, 2D kresba → Čáry a šrafy), aby šla do Anotací.
 */
export function subjectOfCategory(category: Category): LayerSubject {
  const kind = firstKindOf.get(category);
  // Anotace bez kategorie (jako itemSubject) – značka nesmí padnout do modelové vrstvy Značky.
  return kind ? { kind } : { category };
}

/** První šedá vrstva po cestě stromu prvku, pak skupina anotací; null = prvek se kreslí normálně. */
export function halftoneOrigin(
  display: DisplaySettings,
  view: GraphicView,
  subject: LayerSubject,
  groupId?: Id,
): HalftoneOrigin | null {
  const own = layerForSubject(display, subject);
  const path = own ? layerPath(display, own.id) : [];
  const group = groupId ? display.layers[groupId] : undefined;
  for (const layer of group ? [...path, group] : path) {
    if (!layerState(display, view, layer.id).halftone) continue;
    // Z pohledu jen tehdy, když šedou zapnul pohled (ne když v něm má vrstva jen jiný zámek).
    const combo = display.layerCombinations[display.styles[view.styleId]?.layerCombinationId ?? ''];
    return { layer, local: !combo?.states[layer.id]?.halftone };
  }
  return null;
}
