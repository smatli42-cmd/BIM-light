// Fakta základu pro funkci grafiky (základy 11, 30): materiály částí, typ, stav a vrstva Základy (Pasy, Patky).
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { LayerSubject } from '../style/layer-tree.ts';
import type { Footing } from './types.ts';

/** Místo základu ve stromu vrstev: Základy › Pasy nebo Patky (podle tvaru typu). */
export const footingSubject = (m: Model, f: Footing): LayerSubject => ({
  kind: 'footing',
  category: f.category,
  shape: m.footingTypes[f.typeId]?.shape ?? 'strip',
});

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
    layer: footingSubject(m, f),
    ...(f.graphicOverride && { graphicOverride: f.graphicOverride }),
  };
}
