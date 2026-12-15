// Vlastnosti čáry podle hladiny (ED2b, AutoCAD ByLayer; návrh Editor 2D, poznámka ED2b bod 1): hladina =
// skupina anotací (vrstva `kind: 'annotation'` stromu vrstev, žádný druhý systém). Kresba s „Dle hladiny“
// (pen / color / lineType = null) vezme tloušťku, barvu a typ z hladiny; co hladina nemá, dá styl.
// Pořadí v patře 1 funkce grafiky: kategorie Kresba 2D → hladina → vlastní hodnota; styl pohledu, pravidla
// a přepisy (patra 2–6) smějí výsledek dál přepsat (např. Studie vše šedě), jako dřív vlastní čáru.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { GraphicEffect, Layer, LayerLine } from '../style/types.ts';
import type { DraftItem } from './types.ts';

/** Skupina anotací kresby (hladina); null = neexistuje nebo není anotační. */
export function draftLayerOf(m: Model, layerId: Id): Layer | null {
  const l = m.display.layers[layerId];
  return l?.kind === 'annotation' ? l : null;
}

/** Vlastnosti čáry hladiny jako grafika (jen zadaná pole). */
export function layerLineEffect(line: LayerLine | undefined): GraphicEffect {
  return {
    ...(line?.pen !== undefined && { projectionPen: line.pen }),
    ...(line?.color !== undefined && { lineColor: line.color }),
    ...(line?.lineType !== undefined && { lineType: line.lineType }),
  };
}

/** Vlastní tloušťka, barva a typ kresby (jen zadané – null = Dle hladiny). */
export function draftOwnEffect(d: DraftItem): GraphicEffect {
  return {
    ...(d.pen !== null && { projectionPen: d.pen }),
    ...(d.lineType !== null && { lineType: d.lineType }),
    ...(d.color !== null && { lineColor: d.color }),
  };
}

/** Výsledná vlastní čára kresby: vlastní hodnota, jinak hladina (bez stylu – ten doplní funkce grafiky). */
export function draftLineOf(m: Model, d: DraftItem): GraphicEffect {
  return { ...layerLineEffect(draftLayerOf(m, d.annotationLayerId)?.line), ...draftOwnEffect(d) };
}
