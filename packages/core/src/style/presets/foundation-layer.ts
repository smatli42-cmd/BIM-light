// Skupina vrstev Základy (návrh základů 3.11): kořen a podkategorie Pasy a Patky. Prostupy přijdou s prvním
// prostupem, podkladní vrstvy a zemnič se svými prvky. Skupina přijde s prvním základem (footing/follow.ts). Stálá id – doplnění do
// každého projektu dá stejný výsledek.
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings, Layer } from '../types.ts';
import { treeLayerId } from './layer-tree.ts';

export const FOUNDATION_LAYER_ID = treeLayerId('foundations');
const OWN = { kind: 'category', categories: ['footing'] } as const;

const OPENINGS: Layer = {
  ...OWN,
  id: treeLayerId('foundations.openings'),
  name: 'Prostupy',
  key: 'foundations.openings',
  parentId: FOUNDATION_LAYER_ID,
  match: { kinds: ['footing'], shapes: ['opening'] },
};

const BASE: readonly Layer[] = [
  { ...OWN, id: FOUNDATION_LAYER_ID, name: 'Základy', key: 'foundations' },
  {
    ...OWN,
    id: treeLayerId('foundations.strips'),
    name: 'Pasy',
    key: 'foundations.strips',
    parentId: FOUNDATION_LAYER_ID,
  },
  {
    ...OWN,
    id: treeLayerId('foundations.pads'),
    name: 'Patky',
    key: 'foundations.pads',
    parentId: FOUNDATION_LAYER_ID,
    match: { kinds: ['footing'], shapes: ['pad'] },
  },
];

export function withFoundationLayer(d: DisplaySettings, openings = false): DisplaySettings {
  const LAYERS = openings ? [...BASE, OPENINGS] : BASE;
  const own = LAYERS.filter((l) => !d.layers[l.id]);
  if (!own.length) return d;
  const add = Object.fromEntries(own.map((l) => [l.id, l]));
  // V panelu hned za Deskami (základová deska zůstává v nich), doplněná podkategorie za svou skupinou.
  const after = own.length === LAYERS.length ? 'slabs' : LAYERS[LAYERS.length - own.length - 1]?.key;
  const layers: Record<Id, Layer> = {};
  for (const l of Object.values(d.layers)) {
    layers[l.id] = l;
    if (l.key === after) Object.assign(layers, add);
  }
  return { ...d, layers: { ...layers, ...add } };
}
