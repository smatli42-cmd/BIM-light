// Kóty os a skupiny anotací (základ 28): sada ukazuje jen své skupiny, takže kóty ze sady Studie nejsou v sadě Projekt
// vidět. Pohled má za své kóty ze skupin, které ukazuje; ostatní se nemění a jdou do něj přidat.
import type { Dimension } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { switcherStyles } from '../style/sets.ts';
import { activeAnnotationLayer, layerCombinationOf, layerState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { fixtureDims } from './dim-plan.ts';

/** Kóty os místnosti, které patří pohledu: ze skupin v něm viditelných a ze skupiny, do které v něm kóty jdou. */
export function viewFixtureDims(
  m: Model,
  roomId: Id,
  view: View,
  target: Id = activeAnnotationLayer(m, view),
): Dimension[] {
  return fixtureDims(m, roomId).filter(
    (d) => d.annotationLayerId === target || layerState(m.display, view, d.annotationLayerId).visible,
  );
}

/** Sady, ve kterých jsou vidět kóty os místnosti, když v pohledu žádné nejsou; prázdné = kóty jsou tu, nebo nikde. */
export function otherDimStyles(m: Model, roomId: Id, view: View): string[] {
  const all = fixtureDims(m, roomId);
  if (!all.length || viewFixtureDims(m, roomId, view).length) return [];
  const shows = (styleId: Id) => {
    const plain = { ...view, styleId, layerCombinationId: null };
    const states = layerCombinationOf(m.display, plain)?.states;
    return all.some((d) => states?.[d.annotationLayerId]?.visible !== false);
  };
  return switcherStyles(m.display)
    .filter((s) => shows(s.id))
    .map((s) => s.name);
}
