// Rozmístění pohledů kusu na papíře (promítání v 1. kvadrantu, ČSN EN ISO 5456-2): vpravo od čela pohled zleva, řezy
// a ostatní pohledy ve stejné výšce, pod čelem půdorys a vodorovné řezy na stejné svislici, 3D pohled do rohu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Model } from '../model/types.ts';
import { sheetLook } from '../sheet/look.ts';
import { sourceBox, sourceInfo, type Box } from '../sheet/source.ts';
import type { SheetSource } from '../sheet/types.ts';
import { pieceSections, pieceViews3d } from './names.ts';
import type { PieceViewSide } from './types.ts';

/** Mezera mezi pohledy (mm papíru); pod pohledem je místo na titulek. */
const GAP = 12;
const TITLE = 12;

export interface PiecePlacement {
  readonly source: SheetSource;
  readonly anchor: Vec2;
  /** Místo kotvy od levého horního rohu rozmístění (mm papíru, y nahoru – záporné). */
  readonly at: Vec2;
}

interface Cell {
  readonly source: SheetSource;
  readonly box: Box;
  readonly k: number;
  /** Šířka na papíře i s titulkem pod pohledem (titulky vedle sebe se nesmí překrýt). */
  readonly width: number;
}

function cell(m: Model, source: SheetSource): Cell | null {
  const box = sourceBox(m, source);
  const info = sourceInfo(m, source);
  if (!box || !info) return null;
  const h = sheetLook(m.display).g.titleHeight;
  const title = textWidth(`10 ${info.name} 1:${info.scale}`, h) * 1.25;
  return { source, box, k: info.scale, width: Math.max((box.max.x - box.min.x) / info.scale, title) };
}

const ROW: readonly PieceViewSide[] = ['front', 'left', 'section', 'right', 'back', 'sectionLong'];
const COLUMN: readonly PieceViewSide[] = ['top', 'sectionPlan'];

function cells(m: Model, drawingId: Id, sides: readonly PieceViewSide[], skip: ReadonlySet<Id>): Cell[] {
  const all = pieceSections(m, drawingId).filter((s) => !skip.has(s.id));
  return sides.flatMap((side) =>
    all.filter((s) => s.piece.side === side).flatMap((s) => cell(m, { kind: 'section', id: s.id }) ?? []),
  );
}

/** Pohledy výkresu, které na listu ještě nejsou (`skip`), vedle sebe a pod sebou; s celkovou velikostí. */
export function layoutPiece(m: Model, drawingId: Id, skip: ReadonlySet<Id> = new Set()) {
  const row = cells(m, drawingId, ROW, skip);
  const column = cells(m, drawingId, COLUMN, skip);
  const out: PiecePlacement[] = [];
  // Svislice pohledů pod sebou: x počátku výkresu; levý okraj podle nejširší kresby.
  const first = row[0];
  const stack = [...(first ? [first] : []), ...column];
  const left = Math.max(0, ...stack.map((c) => -c.box.min.x / c.k));
  const colWidth = Math.max(0, ...stack.map((c) => left + c.box.min.x / c.k + c.width));
  // Výška řady: společná vodorovná (z = 0 výkresu) podle nejvyšší kresby.
  const top = Math.max(0, ...row.map((c) => c.box.max.y / c.k));
  const rowHeight = row.length ? Math.max(...row.map((c) => top - c.box.min.y / c.k)) + TITLE : 0;
  let x = colWidth + GAP;
  row.forEach((c, i) => {
    const px = i === 0 ? left : x - c.box.min.x / c.k;
    if (i > 0) x += c.width + GAP;
    out.push({ source: c.source, anchor: { x: 0, y: 0 }, at: { x: px, y: -top } });
  });
  let y = rowHeight ? rowHeight + GAP : 0;
  for (const c of column) {
    out.push({ source: c.source, anchor: { x: 0, y: 0 }, at: { x: left, y: -y - c.box.max.y / c.k } });
    y += (c.box.max.y - c.box.min.y) / c.k + TITLE + GAP;
  }
  let x3 = colWidth + GAP;
  let y3 = rowHeight ? rowHeight + GAP : 0;
  for (const v of pieceViews3d(m, drawingId).filter((v) => !skip.has(v.id))) {
    const c = cell(m, { kind: 'view3d', id: v.id });
    if (!c) continue;
    const { box, k } = c;
    out.push({ source: c.source, anchor: { x: 0, y: 0 }, at: { x: x3 - box.min.x / k, y: -(rowHeight ? rowHeight + GAP : 0) - box.max.y / k } }); // prettier-ignore
    x3 += c.width + GAP;
    y3 = Math.max(y3, (rowHeight ? rowHeight + GAP : 0) + (box.max.y - box.min.y) / k + TITLE);
  }
  return { placed: out, w: Math.max(x, x3, colWidth + GAP) - GAP, h: Math.max(y - GAP, y3, rowHeight) };
}
