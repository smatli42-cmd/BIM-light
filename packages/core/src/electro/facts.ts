// Fakta o elektro prvku pro funkci grafiky (základ 11): společná pro kresbu i zásah myší.
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { ElectroElement } from './types.ts';

/**
 * Fakta o elektro prvku pro funkci grafiky (podmínky pravidel: kategorie, profese, skupina…). `groupId`
 * = skupina slotu rámečku, když se liší od skupiny typu.
 */
export function electroFacts(m: Model, el: ElectroElement, groupId?: string): ElementFacts {
  const t = m.electroTypes[el.typeId];
  const group = m.electroGroups[groupId ?? t?.groupId ?? ''];
  return {
    id: el.id,
    category: 'electrical',
    kind: 'electro',
    discipline: el.discipline,
    status: el.status,
    variant: variantKey(el.variant),
    typeId: el.typeId,
    materialIds: [],
    ...(group
      ? {
          electroGroup: group.id,
          ownDefault: { lineColor: group.color },
          ownDefaultSource: `skupina ${group.name}`,
        }
      : {}),
    ...(el.graphicOverride ? { graphicOverride: el.graphicOverride } : {}),
  };
}
