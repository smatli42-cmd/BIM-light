// Kresby, které přerostly výkres (zkušební stavby 9-6): po změně měřítka nebo modelu zasahují mimo rámeček, nebo
// pod razítko, které je zakryje. Situace přes celý list je záměr (razítko stojí nad ní), ta se nehlásí.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { composeSheet, type PlacedDrawing } from './compose.ts';
import type { Rect } from './formats.ts';
import { overlaps, toPaper } from './layout.ts';
import { sourceInfo } from './source.ts';
import { sheetBlockRect } from './title-block.ts';

export interface Overflow {
  readonly drawingId: Id;
  readonly name: string;
  /** Mimo rámeček listu, nebo pod razítkem. */
  readonly over: 'frame' | 'block';
}

/** Přesah, který na papíře není poznat (mm). */
const SLACK = 1;

const outside = (r: Rect, f: Rect) =>
  r.x < f.x - SLACK || r.y < f.y - SLACK || r.x + r.w > f.x + f.w + SLACK || r.y + r.h > f.y + f.h + SLACK;

/** Prochází úsečka obdélníkem? (ořez po stranách, Liang–Barsky) */
function crosses(a: Vec2, b: Vec2, r: Rect): boolean {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  let [t0, t1] = [0, 1];
  for (const [p, q] of [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 <= t1;
}

const outline = (p: Primitive): readonly Vec2[] =>
  p.kind === 'text' ? [p.at, p.at] : p.kind === 'line' ? p.points : p.polygon;

/** Leží v obdélníku papíru něco z kresby? Prázdný roh pootočeného domu nevadí. */
function inkIn(d: PlacedDrawing, r: Rect): boolean {
  return !!d.content?.primitives.some((p) => {
    const pts = outline(p).map((q) => toPaper(d.drawing, d.scale, q));
    const closed = p.kind !== 'line' || p.closed;
    return pts.some((a, i) => {
      const b = pts[i + 1] ?? (closed ? pts[0] : undefined);
      return !!b && crosses(a, b, r);
    });
  });
}

/** Kresby (i s titulkem) mimo rámeček nebo pod razítkem; neexistující výkres = nic. */
export function sheetOverflow(m: Model, sheetId: Id): Overflow[] {
  const c = composeSheet(m, sheetId);
  const sheet = m.sheets[sheetId];
  if (!c || !sheet) return [];
  const b = sheetBlockRect(m, sheet, c.frame);
  const block = { x: b.x + SLACK, y: b.y + SLACK, w: b.w - 2 * SLACK, h: b.h - 2 * SLACK };
  return c.drawings.flatMap((d): Overflow[] => {
    const { source, id } = d.drawing;
    const info = sourceInfo(m, source);
    if (!info || (source.kind === 'view' && m.views[source.id]?.kind === 'site')) return [];
    const at = { drawingId: id, name: info.name };
    const rects = d.title ? [d.rect, d.title.rect] : [d.rect];
    if (rects.some((r) => outside(r, c.frame))) return [{ ...at, over: 'frame' }];
    const under =
      (d.title && overlaps(d.title.rect, block, 0)) || (overlaps(d.rect, block, 0) && inkIn(d, block));
    return under ? [{ ...at, over: 'block' }] : [];
  });
}

const names = (list: readonly Overflow[], over: Overflow['over']) =>
  list
    .filter((x) => x.over === over)
    .map((x) => `„${x.name}“`)
    .join(', ');

/** Věty pro info box výkresu a výsledek exportu; prázdné = vše je na listu. S `drawingId` jen o jedné kresbě. */
export function overflowNotes(m: Model, sheetId: Id, drawingId?: Id): string[] {
  const list = sheetOverflow(m, sheetId).filter((x) => !drawingId || x.drawingId === drawingId);
  const [frame, block] = [names(list, 'frame'), names(list, 'block')];
  return [
    ...(frame ? [`Mimo rámeček výkresu zasahuje ${frame}.`] : []),
    ...(block ? [`Pod razítko zasahuje ${block}.`] : []),
  ];
}
