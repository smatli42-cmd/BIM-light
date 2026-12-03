// Dotaz pro AI: trvale skryté prvky v pohledu (půdorys, řez, 3D) – seznam pro „Odkrýt“ (Revit Zobrazit
// skryté prvky).
import { S } from '../commands/schema.ts';
import { hiddenOf } from '../commands/view/hidden.ts';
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
    'Trvale skryté prvky pohledu (půdorys, řez nebo 3D; příkaz view.hideElements): id, druh (kind: wall, ' +
    'stair, railing, electro, draft, dimension…) a kategorie každého; smazaný prvek má kind null. Dočasné skrytí (Alt+H / Alt+I) vrací dotaz view.temporary.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    const ids = hiddenOf(m, p.viewId);
    return { viewId: p.viewId, elements: ids.map((id) => hiddenEntry(m, id)) };
  },
});
