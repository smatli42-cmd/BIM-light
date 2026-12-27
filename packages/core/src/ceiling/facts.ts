// Fakta podhledu pro funkci grafiky (základy 11, 30): materiály desek, typ, stav a vrstva Podhledy.
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { LayerSubject } from '../style/layer-tree.ts';
import { ceilingTypeIds, type Ceiling } from './types.ts';

export const CEILING_SUBJECT: LayerSubject = { kind: 'ceiling', category: 'ceiling' };

export function ceilingFacts(m: Model, c: Ceiling): ElementFacts {
  const layers = ceilingTypeIds(c).flatMap((id) => m.ceilingTypes[id]?.layers ?? []);
  return {
    id: c.id,
    category: c.category,
    discipline: c.discipline,
    status: c.status,
    variant: variantKey(c.variant),
    typeId: c.typeId,
    materialIds: [...new Set(layers.map((l) => l.materialId))],
    layer: CEILING_SUBJECT,
    ...(c.graphicOverride && { graphicOverride: c.graphicOverride }),
  };
}
