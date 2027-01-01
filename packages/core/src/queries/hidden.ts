// Dotaz pro AI: trvale skryté prvky v pohledu (půdorys, řez, 3D) – seznam pro „Odkrýt“ (Revit Zobrazit
// skryté prvky).
import { S } from '../commands/schema.ts';
import { hiddenOf, setOfView } from '../commands/view/hidden.ts';
import { hiddenCategories } from '../view/hidden-category.ts';
import { hiddenBySet } from '../view/set-hidden.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import { defineQuery } from './types.ts';

/** Skrytá položka pro odpověď dotazu: id, druh z registru a kategorie (vrstva); smazaný prvek = null. */
export function hiddenEntry(m: Model, id: Id) {
  const it = itemOf(m, id);
  return { id, kind: it?.kind ?? null, category: it ? rulesFor(it.kind).category : null };
}

export const viewHidden = defineQuery<{ viewId: string }, unknown>({
  name: 'view.hidden',
  label: 'Skryté prvky v pohledu',
  description:
    'Trvale skryté prvky pohledu (půdorys, řez nebo 3D; příkaz view.hideElements; výkres obkladu má jen kategorie): id, druh (kind: wall, ' +
    'stair, railing, electro, draft, dimension…) a kategorie každého; smazaný prvek má kind null. bySet = prvky, které skrývá sada pohledu (style.hideElements) ve všech svých pohledech. categories = skryté kategorie, do kterých tu nějaký prvek patří: layerId, name, ' +
    'count a by (view = skryl je pohled, set = sada, combination = vlastní kombinace vrstev pohledu); zpět view.unhideCategories / style.unhideCategories. Dočasné skrytí (Alt+H / Alt+I) vrací dotaz view.temporary.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    // Výkres obkladu jednotlivé prvky skrýt neumí, kategorie ano.
    const room = m.roomElevations[p.viewId];
    const ids = room ? [] : hiddenOf(m, p.viewId);
    const styleId = room?.styleId ?? setOfView(m, p.viewId);
    const bySet = {
      styleId,
      name: m.display.styles[styleId]?.name ?? null,
      elements: hiddenBySet(m, styleId).map((id) => hiddenEntry(m, id)),
    };
    const view = m.views[p.viewId] ?? m.views3d[p.viewId] ?? m.sections[p.viewId] ?? room;
    const categories = view ? hiddenCategories(m, view) : [];
    return { viewId: p.viewId, elements: ids.map((id) => hiddenEntry(m, id)), bySet, categories };
  },
});
