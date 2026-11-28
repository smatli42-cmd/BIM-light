// Dotaz pro AI: trvale skryté prvky v pohledu (půdorys, řez, 3D) – seznam pro „Odkrýt“ (Revit Zobrazit
// skryté prvky).
import { S } from '../commands/schema.ts';
import { hiddenOf } from '../commands/view/hidden.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

/** Kategorie skryté položky (prvek, místnost, otvor). */
export function hiddenCategory(m: Model, id: Id): string {
  return m.elements[id]?.category ?? (m.rooms[id] ? 'room' : 'opening');
}

export const viewHidden = defineQuery<{ viewId: string }, unknown>({
  name: 'view.hidden',
  label: 'Skryté prvky v pohledu',
  description:
    'Trvale skryté prvky pohledu (půdorys, řez nebo 3D; příkaz view.hideElements): id a kategorie ' +
    'každého. Dočasné skrytí (Alt+H / Alt+I) vrací dotaz view.temporary.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    const ids = hiddenOf(m, p.viewId);
    return { viewId: p.viewId, elements: ids.map((id) => ({ id, category: hiddenCategory(m, id) })) };
  },
});
