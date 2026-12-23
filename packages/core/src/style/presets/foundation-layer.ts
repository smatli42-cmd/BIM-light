// Skupina vrstev Základy (návrh základů 3.11): kořen a podkategorie Pasy. Patky, podkladní vrstvy, prostupy
// a zemnič přibudou se svými prvky (Z2, Z3). Skupina přijde s prvním základem (footing/follow.ts). Stálá id – doplnění do každého projektu dá stejný výsledek.
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings, Layer } from '../types.ts';
import { treeLayerId } from './layer-tree.ts';

export const FOUNDATION_LAYER_ID = treeLayerId('foundations');
const STRIPS_ID = treeLayerId('foundations.strips');

export function withFoundationLayer(d: DisplaySettings): DisplaySettings {
  if (d.layers[FOUNDATION_LAYER_ID]) return d;
  const root: Layer = {
    id: FOUNDATION_LAYER_ID,
    name: 'Základy',
    kind: 'category',
    categories: ['footing'],
    key: 'foundations',
  };
  const strips: Layer = {
    id: STRIPS_ID,
    name: 'Pasy',
    kind: 'category',
    categories: ['footing'],
    key: 'foundations.strips',
    parentId: root.id,
  };
  // V panelu hned za Deskami (základová deska zůstává v nich); bez nich na konec.
  const layers: Record<Id, Layer> = {};
  for (const l of Object.values(d.layers)) {
    layers[l.id] = l;
    if (l.key === 'slabs') Object.assign(layers, { [root.id]: root, [strips.id]: strips });
  }
  return { ...d, layers: layers[root.id] ? layers : { ...layers, [root.id]: root, [strips.id]: strips } };
}
