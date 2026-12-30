// Řada kót otvorů za kroužky popisek oken (oprava 2026-12-18, Rozhodl Code okna 51): výchozí řada 600 / 800 mm
// před lícem vedla v 1 : 100 přes kroužek popisky (3 mm před lícem, průměr 8 mm na papíře), číslo kóty
// i „výška (parapet)“ pod čarou ležely v kroužku. Výchozí řada se proto odsune za kroužek.
import { carrierOf, distanceToCarrier, type Carrier } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { LabelLayout } from '../../label/layout.ts';
import type { Model } from '../../model/types.ts';
import { openingsOf } from '../../opening/geometry.ts';
import { viewDimensionSettings } from '../../dimension/look.ts';
import { wallGeometry } from '../../wall/geometry.ts';
import { getWall } from '../../wall/queries.ts';
import { openingLabel, tagSpot } from '../../window/opening-label.ts';
import { fillKind } from '../../window/tags.ts';

/** Mezera mezi kroužkem a textem kóty na papíře (mm). */
const CLEAR = 1;

/** Nejvzdálenější místo popisky od líce; kolečko přesně, ne podle mnohoúhelníku kresby. */
function farthest(l: LabelLayout, face: Carrier): number {
  const round = l.radius === null ? [] : [distanceToCarrier(l.center, face) + l.radius];
  const areas = l.radius === null ? l.areas : l.areas.slice(1);
  return Math.max(...round, ...areas.flat().map((p) => distanceToCarrier(p, face)));
}

/**
 * Odstup celkové délky od řetězu: půlka vzdálenosti od stěny, ale vždy tolik, aby její čára nevedla přes čísla
 * řetězu položeného blízko stěny (nález 2026-12-30). Bez pohledu se měřítko nezná a zůstane půlka.
 */
export function totalStep(model: Model, distance: number, viewId: Id | undefined): number {
  const view = viewId ? model.views[viewId] : undefined;
  if (!view) return distance / 2;
  const set = viewDimensionSettings(model.display, view);
  return Math.max(distance / 2, (set.textGap + set.textHeight) * view.scale);
}

/**
 * Výchozí vzdálenost řady od líce `side`: aspoň `distance`, a tak daleko, aby text kóty mezi lícem a čarou
 * minul kroužky popisek oken stěny v měřítku pohledu `viewId`. Bez pohledu beze změny.
 */
export function rowClearOfTags(
  model: Model,
  wallId: Id,
  side: 'ref' | 'opp',
  distance: number,
  viewId: Id | undefined,
): number {
  const view = viewId ? model.views[viewId] : undefined;
  if (!view) return distance;
  const faces = wallGeometry(model, getWall(model, wallId)).faces;
  const here = carrierOf(faces[side]);
  const other = carrierOf(faces[side === 'ref' ? 'opp' : 'ref']);
  const set = viewDimensionSettings(model.display, view);
  const text = (set.textGap + set.textHeight + CLEAR) * view.scale;
  let need = distance;
  for (const o of openingsOf(model, wallId)) {
    const kind = fillKind(model, o);
    const t = kind && openingLabel(model, o, tagSpot(kind), view.scale);
    if (!t) continue;
    if (distanceToCarrier(t.at, other) > distanceToCarrier(t.at, here))
      need = Math.max(need, farthest(t.layout, here) + text);
  }
  return need;
}
