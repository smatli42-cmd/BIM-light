// Body toho, co je v půdorysu nakreslené: přiblížení (Home, Z, AI) a místo, které karta prvku nesmí zakrýt.
import type { Vec2 } from '@bim-light/core';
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
