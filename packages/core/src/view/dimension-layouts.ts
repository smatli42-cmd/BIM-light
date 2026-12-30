// Rozložení trvalých kót pohledu pro ovládání na obrazovce (zásah myší, zámek u čísla; revize 54-2).
// Počítá se jednou pro model a pohled – do výsledku vstupuje jen model (kóty, prvky, na které se odkazují,
// vzhled kót, měřítko a skupiny anotací pohledu). Výřez (posun, zoom) do něj nevstupuje: rozložení je
// v mm modelu a na obrazovku ho převádí až aplikace.
import { dimensionText } from '../dimension/format.ts';
import { layoutDimension, type DimensionLayout } from '../dimension/layout.ts';
import { measureDimension } from '../dimension/measure.ts';
import type { Dimension } from '../dimension/types.ts';
import { viewMemo } from '../memo/model-memo.ts';
import { dimensionLookIn, dimensionLookShown } from '../dimension/look.ts';
import { dimensionFacts, isDimensionVisible, shownDimensions } from './dimension-visible.ts';

/** Viditelná trvalá kóta pohledu: rozložení v mm modelu, text čísla a výška písma na papíře (mm). */
export interface DimensionPlacement {
  readonly dim: Dimension;
  readonly layout: DimensionLayout;
  readonly text: string;
  readonly textHeight: number;
}

/** Rozložení všech viditelných trvalých kót pohledu (pořadí jako v modelu); výsledek je sdílený, neměnit. */
export const viewDimensionLayouts = viewMemo((model, view): readonly DimensionPlacement[] => {
  const out: DimensionPlacement[] = [];
  const shown = shownDimensions(model, view);
  for (const dim of Object.values(model.dimensions)) {
    if (!isDimensionVisible(model, view, dim)) continue;
    const look = dimensionLookIn(model.display, view, dimensionFacts(dim));
    if (!dimensionLookShown(look)) continue; // nic se nekreslí, není co vybrat
    const paper = look.set;
    const layout = layoutDimension(model, dim, view.scale, paper, shown);
    if (!layout) continue;
    const text = dimensionText(dim, measureDimension(model, dim), paper);
    out.push({ dim, layout, text, textHeight: paper.textHeight });
  }
  return out;
});
