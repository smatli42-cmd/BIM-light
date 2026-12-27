// Značka řezu kusu v čele a v půdorysu výkresu jako úchop (připomínka uživatele 2026-12-27): co je pod kurzorem, kam
// tažený řez dojde a jak bude značka vypadat. Kreslí i chytá se tatáž značka.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { MarkPart } from '../section/mark-hit.ts';
import { markPartAt } from '../section/mark-hit.ts';
import type { Section } from '../section/types.ts';
import { boardSpans, onAxes } from './axes.ts';
import { drawPieceCuts } from './cut-marks.ts';
import { cutReach, pieceLine, piecePlace, type PiecePlace } from './lines.ts';
import type { PieceViewSide } from './types.ts';

const placeOf = (m: Model, s: Section): PiecePlace | null => {
  const d = s.piece && m.pieceDrawings[s.piece.drawingId];
  return d ? piecePlace(m, d) : null;
};

/** Značky pohledu; model je neměnný, pohyb myši je proto nepočítá znovu. */
const marks = new WeakMap<Model, Map<Id, ReadonlyMap<Id, readonly Primitive[]>>>();

function marksOf(m: Model, view: Section): ReadonlyMap<Id, readonly Primitive[]> {
  const views = marks.get(m) ?? new Map<Id, ReadonlyMap<Id, readonly Primitive[]>>();
  marks.set(m, views);
  const known = views.get(view.id);
  if (known) return known;
  const by = new Map(drawPieceCuts(m, view).map((x) => [x.cutId, x.prims]));
  views.set(view.id, by);
  return by;
}

/** Řez, jehož značka je pod bodem výkresu pohledu, a její část. */
export function pieceCutAt(
  m: Model,
  viewId: Id,
  p: Vec2,
  tol: number,
): { readonly cutId: Id; readonly part: MarkPart } | null {
  const s = m.sections[viewId];
  if (!s?.piece) return null;
  for (const [cutId, prims] of marksOf(m, s)) {
    const part = markPartAt(prims, p, tol, s.scale);
    if (part) return { cutId, part };
  }
  return null;
}

/** Poloha řezu (mm od kraje kusu jako `at`) pro bod výkresu čela nebo půdorysu, vždy uvnitř kusu. */
export function pieceCutPosition(m: Model, view: Section, cut: Section, p: Vec2): number | null {
  const place = placeOf(m, view);
  const side = cut.piece?.side;
  if (!place || !side) return null;
  const { axes, box: b } = place;
  const zero = toFrame(effectiveFrame(m.sectionPresets, view), onAxes(axes, b.x0, b.y0));
  const at = side === 'section' ? p.x - zero.u : side === 'sectionLong' ? p.y - zero.d : p.y - b.z0;
  return Math.min(Math.max(at, 1), cutReach(b, side) - 1);
}

/** Uložená nebo dopočítaná poloha řezu (mm od kraje kusu). */
export function pieceCutPlace(m: Model, cut: Section): number | null {
  const place = placeOf(m, cut);
  const d = cut.piece && m.pieceDrawings[cut.piece.drawingId];
  if (!place || !d || !cut.piece) return null;
  const { side, at } = cut.piece;
  const { box: b, axes: a } = place;
  const line = pieceLine(m, d, place, side, at);
  if (side === 'sectionPlan') return (line.plane ?? b.z0) - b.z0;
  const [q] = line.points;
  const v = { x: q.x - a.origin.x, y: q.y - a.origin.y };
  return side === 'section'
    ? v.x * a.right.x + v.y * a.right.y - b.x0
    : v.x * a.back.x + v.y * a.back.y - b.y0;
}

const AXIS: Partial<Record<PieceViewSide, 'x' | 'y' | 'z'>> = {
  section: 'x',
  sectionLong: 'y',
  sectionPlan: 'z',
};

/** Menší mezera mezi dílci je vůle zásuvky nebo spára, ne přihrádka (mm). */
const GAP = 40;

/** Přichycení taženého řezu: střed kusu a středy volných míst mezi deskami (přihrádek). */
export function snapPieceCut(m: Model, cut: Section, at: number, tol: number): number {
  const place = placeOf(m, cut);
  const d = cut.piece && m.pieceDrawings[cut.piece.drawingId];
  const axis = cut.piece && AXIS[cut.piece.side];
  if (!place || !d || !axis || !cut.piece) return at;
  const lo = place.box[`${axis}0`];
  const spans = boardSpans(m, d, place.axes, axis).sort((a, b) => a[0] - b[0]);
  const gaps = spans.flatMap(([a], i) => {
    const end = Math.max(...spans.slice(0, i).map((x) => x[1]));
    return i && a - end > GAP ? [(a + end) / 2 - lo] : [];
  });
  const near = [cutReach(place.box, cut.piece.side) / 2, ...gaps]
    .filter((x) => Math.abs(x - at) <= tol)
    .sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
  return near === undefined ? Math.round(at) : Math.round(near * 10) / 10;
}
