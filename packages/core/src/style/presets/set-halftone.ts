// Výchozí stav Šedá v sadách Elektro a Nábytek (etapa H1b): stavba šedě je stav vrstev v kombinaci vrstev
// sady (Revit V/G › Halftone), ne pravidlo grafiky. Elektro: vše kromě Elektra a Místností (i Anotace);
// Nábytek: model kromě Nábytku a Místností, z anotací jen Značky řezů. Vzhled šedé dává styl sady.
import type { Id } from '../../ids/index.ts';
import type { Category } from '../../model/categories.ts';
import type { DisplaySettings, Layer } from '../types.ts';

export type HalftoneSet = 'electro' | 'furniture';

/** Kombinace vrstev sad (stálá id jako electro/display.ts a cabinet/furniture-display.ts). */
export const HALFTONE_SET_COMBOS: Readonly<Record<HalftoneSet, Id>> = {
  electro: 'lc-electro',
  furniture: 'lc-furniture',
};

const KEEP: Readonly<Record<HalftoneSet, readonly Category[]>> = {
  electro: ['electrical', 'room'],
  furniture: ['furniture', 'room'],
};

/** Vrstvy, které jsou v sadě šedé: kořeny modelu a Anotací podle sady, v Nábytku navíc Značky řezů. */
export function halftoneLayerIds(layers: Readonly<Record<Id, Layer>>, set: HalftoneSet): Id[] {
  const keep = KEEP[set];
  const roots = Object.values(layers).filter((l) => l.kind === 'category' && !l.parentId);
  const grey = roots.filter(
    (l) =>
      !l.categories.some((c) => keep.includes(c)) &&
      l.key !== 'hatches' && // šrafy šednou se svým prvkem, samostatná šeď by zešedla i šrafy Elektra
      !(set === 'furniture' && l.key === 'ann'),
  );
  const ids = grey.map((l) => l.id);
  const marks = Object.values(layers).find((l) => l.key === 'ann.sectionMarks');
  if (set === 'furniture' && marks) ids.push(marks.id);
  return ids;
}

/** Nastaví stav Šedá v kombinacích sad (nový projekt po doplnění stromu vrstev); viditelnost nemění. */
export function withSetHalftone(d: DisplaySettings): DisplaySettings {
  const combos = { ...d.layerCombinations };
  for (const set of ['electro', 'furniture'] as const) {
    const combo = combos[HALFTONE_SET_COMBOS[set]];
    if (!combo) continue;
    const states = { ...combo.states };
    for (const id of halftoneLayerIds(d.layers, set)) {
      const cur = states[id] ?? { visible: true, locked: false };
      states[id] = { ...cur, halftone: true };
    }
    combos[combo.id] = { ...combo, states };
  }
  return { ...d, layerCombinations: combos };
}
