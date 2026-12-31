// Vrstva Podhledy (návrh podhledů, kap. 3): přijde do projektu s prvním podhledem (ceiling/follow.ts) nebo
// kaslíkem na trám (beam-box/follow.ts), stálé id.
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings, Layer } from '../types.ts';
import { treeLayerId } from './layer-tree.ts';

export const CEILING_LAYER_ID = treeLayerId('ceilings');

const LAYER: Layer = {
  id: CEILING_LAYER_ID,
  name: 'Podhledy',
  key: 'ceilings',
  kind: 'category',
  categories: ['ceiling'],
};

export function withCeilingLayer(d: DisplaySettings): DisplaySettings {
  if (d.layers[LAYER.id]) return d;
  // V panelu hned za Deskami.
  const layers: Record<Id, Layer> = {};
  for (const l of Object.values(d.layers)) {
    layers[l.id] = l;
    if (l.key === 'slabs') layers[LAYER.id] = LAYER;
  }
  return { ...d, layers: { ...layers, [LAYER.id]: LAYER } };
}
