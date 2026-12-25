// Fakta o místnosti pro funkci grafiky (základ 11).
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { Room } from './types.ts';

/** Fakta o místnosti pro funkci grafiky; barva kategorie je výchozí výplň (patro 1). */
export function roomFacts(model: Model, r: Room): ElementFacts {
  const cat = model.roomCategories[r.categoryId ?? ''];
  const f = {
    roomCategory: r.categoryId ?? '',
    ...(cat && { ownDefault: { fillColor: cat.color } }),
    id: r.id,
    category: 'room' as const,
    discipline: r.discipline,
    status: r.status,
    variant: variantKey(r.variant),
    typeId: '',
    materialIds: [],
  };
  return r.graphicOverride ? { ...f, graphicOverride: r.graphicOverride } : f;
}
