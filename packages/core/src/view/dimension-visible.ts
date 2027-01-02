// Které kóty pohled kreslí a co o nich ví funkce grafiky.
import type { Placed, ShownDims } from '../dimension/row.ts';
import { textWidth } from '../drawing/text-width.ts';
import { isCeilingDimension, isFootingDimension, type Dimension } from '../dimension/types.ts';
import { viewMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { drawSectionMarks } from '../section/mark.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { annotationState } from './effective.ts';
import { viewShows } from './hidden.ts';
import { dimensionRefsShown } from './ref-shown.ts';
import type { View } from './types.ts';

/** Fakta o kótě pro funkci grafiky (anotace má kategorii „dimension“). */
export function dimensionFacts(d: Pick<Dimension, 'id' | 'annotationLayerId'>): ElementFacts {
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
 * v pohledu (revize 34-2: kótu jde skrýt jako každý jiný druh). Kóta k prvku, který pohled nekreslí, se nekreslí.
 */
export const isDimensionVisible = (model: Model, view: View, d: Dimension): boolean =>
  d.storeyId === view.storeyId &&
  // Kóty základů patří do půdorysu základů, ostatní do běžného (návrh základů 3.10).
  isFootingDimension(d) === (view.kind === 'foundation') &&
  // Kóty podhledu jen do pohledu na strop, ostatní kóty podlaží jsou i v něm.
  (view.kind === 'ceiling' || !isCeilingDimension(d)) &&
  annotationState(model.display, view, { kind: 'dimension' }, d.annotationLayerId).visible &&
  viewShows(model, view, d.id) &&
  dimensionRefsShown(model, view, d);

/** Písmena a šipky značek řezů jako obsazená místa pro čísla kót (rozměr v mm na papíře). */
const markPlaces = (model: Model, view: View): Placed[] =>
  drawSectionMarks(model, view).flatMap((p): Placed[] => {
    if (p.kind === 'text') {
      return [{ at: p.at, angle: p.angle, text: p.text, size: [textWidth(p.text, p.heightMm), p.heightMm] }];
    }
    const [a, b] = p.kind === 'line' && p.source.role === 'šipka řezu' ? p.points : [];
    if (!a || !b) return [];
    const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const long = Math.hypot(b.x - a.x, b.y - a.y) / view.scale;
    return [{ at, angle: Math.atan2(b.y - a.y, b.x - a.x), text: '', size: [long, ARROW_MM] }];
  });
/** Šířka šipky značky řezu na papíře (mm). */
const ARROW_MM = 2;

/** Id kót, které pohled kreslí (jednou pro model a pohled); jen jim ustupují čísla v řadě (dimension/row.ts). */
export const shownDimensions = viewMemo((model, view): ShownDims => {
  const ids = Object.values(model.dimensions)
    .filter((d) => isDimensionVisible(model, view, d))
    .map((d) => d.id);
  return Object.assign(new Set(ids), { marks: ids.length ? markPlaces(model, view) : [] });
});
