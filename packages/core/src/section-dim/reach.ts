// Dosah kótovaného dílce napříč kótou (pokyn uživatele 2026-12-12 „u kot musi fungovat odkazove cary jako
// u normalnich kot“): odkazová čára kóty v řezu vede od okraje dílce (s mezerou) ke kótovací čáře. U svislé
// kóty (úrovně) je to rozsah dílce po výkrese (u), u vodorovné (boky) rozsah výškový (z). Jen dílce skříní;
// u ostatních odkazů zůstává krátká odkazová čára napříč kótovací čarou.
import { sheetPoints } from '../cabinet/board-points.ts';
import { boardSpan } from '../cabinet/board-refs.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { dot } from '../geometry/index.ts';
import { sideAxis } from './draw.ts';
import { pointOf } from './line-ends.ts';
import { lineRun } from './layer-lines.ts';
import { lineDir, refLine } from './points.ts';
import type { SectionDimOrientation, SectionDimRef, SectionLayerRef } from './types.ts';

/** Šikmá čára: u kolmé kóty její konce, jinak místo, kde se měří; vrstvy stěny a desky jako jejich líce (krátce). */
function layerReach(
  m: Model,
  s: Section,
  r: SectionLayerRef,
  o: SectionDimOrientation,
): [number, number] | null {
  const l = refLine(m, s, r);
  if (!l || lineRun(l) !== 'sloped') return null;
  if (o === 'aligned') return [dot(l.a, lineDir(l)), dot(l.b, lineDir(l))];
  const v = o === 'vertical' ? r.spot?.x : r.spot?.y;
  return v === undefined ? null : [v, v];
}

/** Rozsah prvku napříč kótou [od, do]; null = neznámý (krátká odkazová čára). */
export function sectionRefReach(
  model: Model,
  s: Section,
  ref: SectionDimRef,
  o: SectionDimOrientation = 'vertical',
): [number, number] | null {
  if (ref.kind === 'layer') return layerReach(model, s, ref, o);
  const end = pointOf(model, s, ref);
  if (end) {
    const v =
      o === 'vertical'
        ? end.at.x
        : o === 'horizontal' || !end.dir
          ? end.at.y
          : dot(end.at, sideAxis(end.dir));
    return [v, v];
  }
  // Vrchol obrysu: odkazová čára vede od něj, ne od okraje dílce.
  if (ref.kind === 'board' && ref.edge === 'point') {
    const p = sheetPoints(model, s, ref.cabinetId, ref.boardId)[ref.vertex ?? 0];
    return p ? [p.x, p.x] : null;
  }
  if (ref.kind === 'side' && ref.side === 'point' && ref.boardId) {
    const p = sheetPoints(model, s, ref.elementId, ref.boardId)[ref.vertex ?? 0];
    return p ? [p.y, p.y] : null;
  }
  if (ref.kind === 'board') {
    const b = boardSpan(model, s, ref.cabinetId, ref.boardId);
    return b ? [b.u0, b.u1] : null;
  }
  if (ref.kind === 'side' && ref.boardId) {
    const b = boardSpan(model, s, ref.elementId, ref.boardId);
    return b ? [b.z0, b.z1] : null;
  }
  return null;
}
