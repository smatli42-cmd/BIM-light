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
import type { Sheet, SheetDrawing } from './types.ts';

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
export function inkIn(d: PlacedDrawing, r: Rect): boolean {
  return !!d.content?.primitives.some((p) => {
    const pts = outline(p).map((q) => toPaper(d.drawing, d.scale, q));
    const closed = p.kind !== 'line' || p.closed;
    return pts.some((a, i) => {
      const b = pts[i + 1] ?? (closed ? pts[0] : undefined);
      return !!b && crosses(a, b, r);
    });
  });
}

/** Kam kresby smějí: rámeček listu a razítko (mm papíru); `block` je zmenšené o nepoznatelný přesah. */
export interface SheetRoom {
  readonly frame: Rect;
  readonly stamp: Rect;
  readonly block: Rect;
}

export function sheetRoom(m: Model, sheet: Sheet, frame: Rect): SheetRoom {
  const b = sheetBlockRect(m, sheet, frame);
  return {
    frame,
    stamp: b,
    block: { x: b.x + SLACK, y: b.y + SLACK, w: b.w - 2 * SLACK, h: b.h - 2 * SLACK },
  };
}

/** Situace smí přes celý list i pod razítko, chybějící pohled se hlásí jinde – ty přesah nemají. */
export function watched(m: Model, { source }: SheetDrawing): boolean {
  return !!sourceInfo(m, source) && !(source.kind === 'view' && m.views[source.id]?.kind === 'site');
}

/** Co přesahuje kresba s obdélníkem `rect` a titulkem `title`; `inked` = leží pod razítkem něco z kresby? */
export function overRoom(
  { frame, block }: SheetRoom,
  rect: Rect,
  title: Rect | undefined,
  inked: () => boolean,
): Overflow['over'] | null {
  if (outside(rect, frame) || (title && outside(title, frame))) return 'frame';
  if (title && overlaps(title, block, 0)) return 'block';
  return overlaps(rect, block, 0) && inked() ? 'block' : null;
}

/** Kresby (i s titulkem) mimo rámeček nebo pod razítkem; neexistující výkres = nic. */
export function sheetOverflow(m: Model, sheetId: Id): Overflow[] {
  const c = composeSheet(m, sheetId);
  const sheet = m.sheets[sheetId];
  if (!c || !sheet) return [];
  const room = sheetRoom(m, sheet, c.frame);
  return c.drawings.flatMap((d): Overflow[] => {
    if (!watched(m, d.drawing)) return [];
    const over = overRoom(room, d.rect, d.title?.rect, () => inkIn(d, room.block));
    const name = sourceInfo(m, d.drawing.source)?.name ?? '';
    return over ? [{ drawingId: d.drawing.id, name, over }] : [];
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
