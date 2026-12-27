// Rozkreslený tvar jako položka 2D kresby: stejná hladina a vlastnosti čáry, jaké dostane po dokončení
// (draft.create), takže náhled v řezu a na výkrese má tloušťku a typ čáry výsledku. Barvou se kreslí pomocnou (AUX) jako jinde.
import { draftLayer, type DraftItem, type DraftOwner, type DraftShape, type Model } from '@bim-light/core';
import type { DraftDefaults } from '../../../session/draft-defaults.ts';

export function previewItem(
  m: Model,
  owner: DraftOwner,
  shape: DraftShape,
  d: Pick<DraftDefaults, 'pen' | 'lineType' | 'color' | 'layerId'>,
): DraftItem {
  const own = d.layerId && m.display.layers[d.layerId] ? d.layerId : undefined;
  return {
    ...{ id: 'náhled', owner, shape, pen: d.pen, lineType: d.lineType, color: d.color },
    annotationLayerId: draftLayer(m, owner, own),
    locked: false,
  };
}
