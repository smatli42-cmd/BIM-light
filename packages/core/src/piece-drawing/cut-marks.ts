// Značky řezů kusu v jeho čele a půdorysu: odkud jsou řezy A, B… vedené. Kreslí je tatáž značka jako řezy domu.
import type { SheetEdge } from '../cabinet/assembly-dims.ts';
import { assemblyRowsShown, viewAutoDims } from '../cabinet/section-dims.ts';
import { CABINET_DIM_ROW_MM } from '../cabinet/section-rects.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame, type SectionFrame } from '../section/frame.ts';
import { drawSectionMark, markGraphics } from '../section/mark.ts';
import type { MarkRect } from '../section/mark-place.ts';
import type { Section } from '../section/types.ts';
import { layerState } from '../view/effective.ts';
import { onAxes, toAxes } from './axes.ts';
import { piecePlace } from './lines.ts';
import { pieceSections } from './names.ts';
import { pieceSheetBox } from './sheet-box.ts';
import type { PieceViewSide } from './types.ts';

/** Přesah značky řezu za kus (mm papíru): volná strana a strana s řadami kót (pod kusem a vlevo). */
const OVER = 8;
const OVER_DIMS = 34;
/** Výkres sestavy: značka začíná až za poslední společnou řadou kót (assembly-dims.ts). */
const PAST_ROWS = 16;

type Reach = Readonly<Record<SheetEdge, number>>;

/** Přesahy značky na papíře podle toho, kde v pohledu leží řady kót. */
function reach(m: Model, s: Section, f: SectionFrame): Reach {
  const rows = assemblyRowsShown(m, s, f);
  if (!rows) {
    const far = s.cabinetChains ? OVER_DIMS : OVER;
    // Další sloupec zásuvek s jiným dělením má řadu vpravo od kusu.
    const u1 = pieceSheetBox(m, s, f)?.u1 ?? Infinity;
    const beside = viewAutoDims(m, s, f).some((d) => d.vertical && d.a.x > u1);
    return { bottom: far, left: far, top: OVER, right: beside ? OVER_DIMS : OVER };
  }
  const past = (n: number) => (n ? n * CABINET_DIM_ROW_MM + PAST_ROWS : OVER);
  return {
    ...{ bottom: past(rows.bottom), left: past(rows.left) },
    ...{ top: past(rows.top), right: past(rows.right) },
  };
}

/** Čára řezu `cut` na výkrese pohledu `s`; null = v tomto pohledu je řez plocha, ne čára. */
function lineOn(m: Model, s: Section, cut: Section, over: Reach): [Vec2, Vec2] | null {
  const d = s.piece && m.pieceDrawings[s.piece.drawingId];
  const p = d && piecePlace(m, d);
  if (!p || !cut.piece) return null;
  const { axes: a, box: b } = p;
  const f = effectiveFrame(m.sectionPresets, s);
  const top = s.piece?.side === 'top';
  const at = (x: number, y: number) => toFrame(f, onAxes(a, x, y));
  const local = toAxes(a, cut.points[0] as Vec2);
  const side: PieceViewSide = cut.piece.side;
  const turned = ([q, r]: [Vec2, Vec2]): [Vec2, Vec2] =>
    cut.piece?.look === 'left' || cut.piece?.look === 'front' ? [r, q] : [q, r];
  if (side === 'section') {
    const u = at(local.x, 0).u;
    const [lo, hi] = top ? [at(0, b.y0).d, at(0, b.y1).d] : [b.z0, b.z1];
    return turned([
      { x: u, y: hi + over.top * s.scale },
      { x: u, y: lo - over.bottom * s.scale },
    ]);
  }
  const [u0, u1] = [at(b.x0, 0).u - over.left * s.scale, at(b.x1, 0).u + over.right * s.scale];
  if (side === 'sectionLong' && top) {
    const v = at(0, local.y).d;
    return turned([
      { x: u0, y: v },
      { x: u1, y: v },
    ]);
  }
  if (side === 'sectionPlan' && !top && cut.piece.plane !== undefined)
    return [
      { x: u1, y: cut.piece.plane },
      { x: u0, y: cut.piece.plane },
    ];
  return null;
}

export interface PieceCutMark {
  readonly cutId: Id;
  readonly prims: Primitive[];
}

/** Značky řezů téhož výkresu kusu v čele a v půdorysu. */
export function drawPieceCuts(m: Model, s: Section): PieceCutMark[] {
  const piece = s.piece;
  if (!piece || (piece.side !== 'top' && piece.side !== 'front')) return [];
  const taken: MarkRect[] = [];
  const over = reach(m, s, effectiveFrame(m.sectionPresets, s));
  return pieceSections(m, piece.drawingId).flatMap((cut) => {
    if (cut.kind !== 'section' || cut.id === s.id) return [];
    // Kategorie „značky řezů nábytku“ se týká půdorysů domu; tady rozhoduje jen skupina anotací.
    if (!layerState(m.display, s, cut.annotationLayerId).visible) return [];
    const points = lineOn(m, s, cut, over);
    if (!points) return [];
    const prims = drawSectionMark({ ...cut, points }, markGraphics(m, s, cut), s.scale, taken, true);
    return [{ cutId: cut.id, prims }];
  });
}
