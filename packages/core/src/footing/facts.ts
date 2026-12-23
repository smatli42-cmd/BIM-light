// Fakta základu pro funkci grafiky (základy 11, 30): materiály částí, typ, stav a vrstva Základy.
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { Footing } from './types.ts';

export function footingFacts(m: Model, f: Footing): ElementFacts {
  const parts = m.footingTypes[f.typeId]?.parts ?? [];
  return {
    id: f.id,
    category: f.category,
    discipline: f.discipline,
    status: f.status,
    variant: variantKey(f.variant),
    typeId: f.typeId,
    materialIds: [...new Set(parts.map((p) => p.materialId))],
    layer: { kind: 'footing', category: f.category },
    ...(f.graphicOverride && { graphicOverride: f.graphicOverride }),
  };
}
