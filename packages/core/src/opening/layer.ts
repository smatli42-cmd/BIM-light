// Do které vrstvy patří otvor (STAV-okna-dvere 41): podle druhu výplně do Oken nebo do Dveří; nika a prázdný
// otvor k Oknům (kategorie `opening`). Kategorie grafiky prvku (pera, pravidla stylů) zůstává `opening`.
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { LayerSubject } from '../style/layer-tree.ts';
import type { LayerState } from '../style/types.ts';
import { subjectState } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import type { Opening } from './types.ts';

/** Předmět stromu vrstev pro otvor ve stěně nebo v desce. */
export function openingSubject(m: Model, o: Opening | SlabOpening): LayerSubject {
  const type = o.fill ? m.windowTypes[o.fill.typeId] : undefined;
  return { kind: 'opening', category: type?.kind ?? 'opening' };
}

/** Viditelnost, zámek a šedá vrstvy otvoru v pohledu. */
export const openingLayerState = (m: Model, view: GraphicView, o: Opening | SlabOpening): LayerState =>
  subjectState(m.display, view, openingSubject(m, o));
