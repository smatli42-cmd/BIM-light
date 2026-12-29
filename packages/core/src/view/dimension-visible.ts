// Které kóty pohled kreslí a co o nich ví funkce grafiky.
import type { ShownDims } from '../dimension/row.ts';
import { isCeilingDimension, isFootingDimension, type Dimension } from '../dimension/types.ts';
import { viewMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { annotationState } from './effective.ts';
import { viewShows } from './hidden.ts';
import { dimensionPhaseHidden } from './phase-hidden.ts';
import type { View } from './types.ts';

/** Fakta o kótě pro funkci grafiky (anotace má kategorii „dimension“). */
export function dimensionFacts(d: Dimension): ElementFacts {
  return {
    id: d.id,
    category: 'dimension',
    discipline: '',
    status: '',
    variant: 'main',
    typeId: '',
    materialIds: [],
    layer: { kind: 'dimension' },
    annotationLayerId: d.annotationLayerId,
  };
}

/**
 * Je kóta v pohledu vidět? Podle skupiny anotací (zámek platí i bez ohledu na to, základ 28) a skrytí
 * v pohledu (revize 34-2: kótu jde skrýt jako každý jiný druh). Kóta k prvku skrytému fází se nekreslí.
 */
export const isDimensionVisible = (model: Model, view: View, d: Dimension): boolean =>
  d.storeyId === view.storeyId &&
  // Kóty základů patří do půdorysu základů, ostatní do běžného (návrh základů 3.10).
  isFootingDimension(d) === (view.kind === 'foundation') &&
  // Kóty podhledu jen do pohledu na strop, ostatní kóty podlaží jsou i v něm.
  (view.kind === 'ceiling' || !isCeilingDimension(d)) &&
  annotationState(model.display, view, { kind: 'dimension' }, d.annotationLayerId).visible &&
  viewShows(model, view, d.id) &&
  !dimensionPhaseHidden(model, view, d);

/** Id kót, které pohled kreslí (jednou pro model a pohled); jen jim ustupují čísla v řadě (dimension/row.ts). */
export const shownDimensions = viewMemo(
  (model, view): ShownDims =>
    new Set(
      Object.values(model.dimensions)
        .filter((d) => isDimensionVisible(model, view, d))
        .map((d) => d.id),
    ),
);
