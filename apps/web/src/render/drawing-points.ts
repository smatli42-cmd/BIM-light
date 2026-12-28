// Body toho, co je v půdorysu nakreslené: přiblížení (Home, Z, AI) a místo, které karta prvku nesmí zakrýt.
import { allWallGeometry, type Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { viewDrawing } from './drawings.ts';

/** Body primitiv kresby (všech, nebo jen prvků `ids`). */
export function drawingPoints(s: Session, ids: ReadonlySet<string> | null): Vec2[] {
  const out: Vec2[] = [];
  for (const p of viewDrawing(s, s.model, s.viewId).primitives) {
    if (ids && !ids.has(p.source.elementId ?? '')) continue;
    if (p.kind === 'line') out.push(...p.points);
    else if (p.kind === 'text') out.push(p.at);
    else out.push(...p.polygon);
  }
  return out;
}

/** Body celého půdorysu základů (kresba i stěny podlaží, pod kterými základ ještě není); jiný pohled = null. */
export function foundationPoints(s: Session): Vec2[] | null {
  if (s.model.views[s.viewId]?.kind !== 'foundation') return null;
  const walls = [...allWallGeometry(s.model, s.storeyId).values()].flatMap((g) => g.outlines.flat());
  return [...walls, ...drawingPoints(s, null)];
}
