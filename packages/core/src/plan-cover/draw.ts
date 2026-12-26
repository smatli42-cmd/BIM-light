// Nábytek v kresbě půdorysu: skříně, předměty, pracovní desky a značky 2D, které do pořadí vstupují, a jejich
// vzájemné zakrytí podle výšky.
import { drawCabinets } from '../cabinet/draw-view.ts';
import { group, SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawItems } from '../item/draw-view.ts';
import { viewMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { drawSymbols } from '../symbol/draw.ts';
import type { View } from '../view/types.ts';
import { drawWorktops } from '../worktop/draw-view.ts';
import { coverFurniture, type CoveredFurniture } from './cover.ts';

const uncovered = (m: Model, view: View, log?: SkipLog): Primitive[] => [
  ...group(log, 'cabinet', () => drawCabinets(m, view, log)),
  ...group(log, 'item', () => drawItems(m, view, log)),
  ...group(log, 'worktop', () => drawWorktops(m, view, log)),
  ...group(log, 'symbol', () =>
    drawSymbols(m, view, { kind: 'storey', storeyId: view.storeyId }, log, (s) => !!s.planOrder),
  ),
];

/** Čáry nábytku podlaží. Spadne-li výpočet zakrytí, kreslí se nábytek celý a chyba se zapíše. */
export function drawFurniture(m: Model, view: View, log: SkipLog): Primitive[] {
  const all = uncovered(m, view, log);
  try {
    return coverFurniture(m, view, all).primitives;
  } catch (e) {
    log.add('cabinet', null, e);
    return all;
  }
}

/**
 * Zakrytí všech kusů v půdorysu (info box, dotaz furniture.planCover). Vadný kus se přeskočí jako v kresbě; proč,
 * řekne dotaz drawing.skipped.
 */
export const furnitureCover = viewMemo((m, view): CoveredFurniture['pieces'] => {
  try {
    return coverFurniture(m, view, uncovered(m, view, new SkipLog())).pieces;
  } catch {
    return new Map();
  }
});
