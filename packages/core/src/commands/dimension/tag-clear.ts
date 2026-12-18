// Řada kót otvorů za kroužky popisek oken (oprava 2026-12-18, Rozhodl Code okna 51): výchozí řada 600 / 800 mm
// před lícem vedla v 1 : 100 přes kroužek popisky (3 mm před lícem, průměr 8 mm na papíře), číslo kóty
// i „výška (parapet)“ pod čarou ležely v kroužku. Výchozí řada se proto odsune za kroužek.
import { carrierOf, distanceToCarrier } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { openingsOf } from '../../opening/geometry.ts';
import { viewDimensionSettings } from '../../style/dimension-settings.ts';
import { wallGeometry } from '../../wall/geometry.ts';
import { getWall } from '../../wall/queries.ts';
import { tagGeometry } from '../../window/plan-tags.ts';

/** Mezera mezi kroužkem a textem kóty na papíře (mm). */
const CLEAR = 1;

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
    const t = tagGeometry(model, o, view.scale, model.display.paperSizes);
    if (!t) continue;
    const d = distanceToCarrier(t.center, here);
    if (distanceToCarrier(t.center, other) > d) need = Math.max(need, d + t.r + text);
  }
  return need;
}
