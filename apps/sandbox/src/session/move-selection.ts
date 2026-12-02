// Výběr jako parametry společné služby přesunu a kopie (selection.move / selection.copy / selection.copyArray):
// všechny druhy prvků, které výběr umí. Výškové kóty z okna řezu (praporky) se tu neposouvají – mají
// vlastní tažení po výkrese; výšková kóta v půdorysu ano.
import { selectionSize, type Model, type SelectionIds } from '@bim-light/core';
import type { Selection } from './selection.ts';

export function moveSelectionParams(sel: Selection, model: Model): SelectionIds {
  const out: SelectionIds = {
    wallIds: sel.walls,
    openingIds: sel.openings,
    slabIds: sel.slabs,
    roofIds: sel.roofs,
    beamIds: sel.beams,
    stairIds: sel.stairs,
    railingIds: sel.railings,
    slabOpeningIds: sel.slabOpenings,
    roomIds: sel.rooms,
    dimensionIds: sel.dims,
    planLevelDimIds: sel.levelDims.filter((id) => !!model.planLevelDims[id]),
    sectionIds: sel.sections,
    draftIds: sel.drafts,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.length)) as SelectionIds;
}

/** Je ve výběru něco, co jde přesunout / kopírovat společnou službou? */
export const hasMovable = (sel: Selection, model: Model) =>
  selectionSize(moveSelectionParams(sel, model)) > 0;
