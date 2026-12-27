// Značky řezů kusu v jeho čele a půdorysu: odkud jsou řezy A, B… vedené. Kreslí je tatáž značka jako řezy domu.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { drawSectionMark, markGraphics } from '../section/mark.ts';
import type { MarkRect } from '../section/mark-place.ts';
import type { Section } from '../section/types.ts';
import { layerState } from '../view/effective.ts';
import { onAxes, toAxes } from './axes.ts';
import { piecePlace } from './lines.ts';
import { pieceSections } from './names.ts';
import type { PieceViewSide } from './types.ts';

/** Přesah značky řezu za kus (mm papíru): volná strana a strana s řadami kót (pod kusem a vlevo). */
const OVER = 8;
const OVER_DIMS = 34;

/** Čára řezu `cut` na výkrese pohledu `s`; null = v tomto pohledu je řez plocha, ne čára. */
function lineOn(m: Model, s: Section, cut: Section): [Vec2, Vec2] | null {
  const d = s.piece && m.pieceDrawings[s.piece.drawingId];
  const p = d && piecePlace(m, d);
  if (!p || !cut.piece) return null;
  const { axes: a, box: b } = p;
  const f = effectiveFrame(m.sectionPresets, s);
  const top = s.piece?.side === 'top';
  const over = OVER * s.scale;
  const far = (s.cabinetChains ? OVER_DIMS : OVER) * s.scale;
  const at = (x: number, y: number) => toFrame(f, onAxes(a, x, y));
  const local = toAxes(a, cut.points[0] as Vec2);
  const side: PieceViewSide = cut.piece.side;
  if (side === 'section') {
    const u = at(local.x, 0).u;
    const [lo, hi] = top ? [at(0, b.y0).d, at(0, b.y1).d] : [b.z0, b.z1];
    return [
      { x: u, y: hi + over },
      { x: u, y: lo - far },
    ];
  }
  const [u0, u1] = [at(b.x0, 0).u - far, at(b.x1, 0).u + over];
  if (side === 'sectionLong' && top) {
    const v = at(0, local.y).d;
    return [
      { x: u0, y: v },
      { x: u1, y: v },
    ];
  }
  if (side === 'sectionPlan' && !top && cut.piece.plane !== undefined)
    return [
      { x: u1, y: cut.piece.plane },
      { x: u0, y: cut.piece.plane },
    ];
  return null;
}

/** Značky řezů téhož výkresu kusu v čele a v půdorysu. */
export function drawPieceCuts(m: Model, s: Section): Primitive[] {
  const piece = s.piece;
  if (!piece || (piece.side !== 'top' && piece.side !== 'front')) return [];
  const taken: MarkRect[] = [];
  return pieceSections(m, piece.drawingId).flatMap((cut) => {
    if (cut.kind !== 'section' || cut.id === s.id) return [];
    // Kategorie „značky řezů nábytku“ se týká půdorysů domu; tady rozhoduje jen skupina anotací.
    if (!layerState(m.display, s, cut.annotationLayerId).visible) return [];
    const points = lineOn(m, s, cut);
    return points ? drawSectionMark({ ...cut, points }, markGraphics(m, s, cut), s.scale, taken, true) : [];
  });
}
