// Složení výkresu (návrh výkresových listů 3.5–3.7): papír, ořez, rámeček a razítko jako kresba v mm papíru
// (měřítko 1) + kresby pohledů, každá ve svém měřítku s převodem na papír a ořezem na rozsah pohledu.
// Vykreslení (canvas, později PDF) jen kreslí: list zná jádro celý (základy 4, 22).
import { textWidth } from '../drawing/text-width.ts';
import { anchorAboveLine, TEXT_DESCENT, TEXT_PAD } from './text-place.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sheetsOf } from './folders.ts';
import { frameRect, paperSize, type Rect, type Size } from './formats.ts';
import { drawingRect, TITLE_GAP } from './layout.ts';
import { sheetLook, type SheetLook } from './look.ts';
import { sourceDrawing, sourceInfo } from './source.ts';
import { drawTitleBlock } from './title-block.ts';
import type { Sheet, SheetDrawing } from './types.ts';

/** Kresba pohledu na listu: primitiva v souřadnicích pohledu + převod na papír a ořez (mm papíru). */
export interface PlacedDrawing {
  readonly drawing: SheetDrawing;
  /** null = pohled chybí (náhradní obdélník je v `paper`). */
  readonly content: Drawing | null;
  readonly scale: number;
  readonly rect: Rect;
  /** Pořadí kresby na listu (1, 2…) pro titulek. */
  readonly index: number;
}

export interface ComposedSheet {
  readonly size: Size;
  readonly frame: Rect;
  /** Rámeček, razítko, titulky a značky chybějících pohledů v mm papíru (měřítko 1). */
  readonly paper: Drawing;
  readonly drawings: readonly PlacedDrawing[];
}

const src = (role: string, id?: Id) => (id ? { role, elementId: id } : { role });

const rectLine = (r: Rect, stroke: SheetLook['frame'], role: string, id?: Id): Primitive => ({
  kind: 'line',
  points: [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ],
  closed: true,
  stroke,
  source: src(role, id),
});

const text = (at: Vec2, t: string, h: number, look: SheetLook, role: string, bold = false): Primitive => ({
  kind: 'text',
  at,
  text: t,
  heightMm: h,
  angle: 0,
  align: 'left',
  bold,
  color: look.color,
  source: src(role),
});

/** Titulek kresby pod ní (① NÁZEV 1:50; 3.5) a podtržení. */
export function drawingTitle(m: Model, p: PlacedDrawing, look: SheetLook): Primitive[] {
  if (p.drawing.showTitle === false) return [];
  const name = p.drawing.title ?? sourceInfo(m, p.drawing.source)?.name ?? '';
  const scale = p.content ? `  ${'1:' + p.scale}` : '';
  const h = look.g.titleHeight;
  const label = `${p.index}  ${name.toUpperCase()}${scale}`;
  // Čára titulku pod textem, text nad ní s odsazením (text-place.ts); čára sahá přes celý text.
  const lineY = p.rect.y - TITLE_GAP - h - TEXT_PAD - TEXT_DESCENT * h;
  const base = { x: p.rect.x, y: anchorAboveLine(lineY, h) };
  const under: Primitive = {
    kind: 'line',
    points: [
      { x: base.x, y: lineY },
      { x: base.x + Math.max(20, textWidth(label, h) * 1.25), y: lineY },
    ],
    closed: false,
    stroke: look.grid,
    source: src('drawingTitle', p.drawing.id),
  };
  return [
    { ...text(base, label, h, look, 'drawingTitle', true), source: src('drawingTitle', p.drawing.id) },
    under,
  ];
}

/** Značka chybějícího pohledu (kresba zůstane, pohled zmizel; 3.5). */
function missing(p: PlacedDrawing, look: SheetLook): Primitive[] {
  const r = p.rect;
  const at = { x: r.x + 2, y: r.y + r.h / 2 };
  return [
    rectLine(r, look.grid, 'missingView', p.drawing.id),
    text(at, 'chybí pohled', look.g.valueHeight, look, 'missingView'),
  ];
}

/** Složený výkres; neexistující výkres = null. */
export function composeSheet(m: Model, sheetId: Id): ComposedSheet | null {
  const sheet: Sheet | undefined = sheetsOf(m)[sheetId];
  if (!sheet) return null;
  const look = sheetLook(m.display);
  const size = paperSize(sheet.format);
  const frame = frameRect(sheet.format);
  const drawings: PlacedDrawing[] = sheet.drawings.map((d, i) => ({
    drawing: d,
    content: sourceDrawing(m, d.source),
    scale: sourceInfo(m, d.source)?.scale ?? 1,
    rect: drawingRect(m, d),
    index: i + 1,
  }));
  const prims: Primitive[] = [
    rectLine({ x: 0, y: 0, w: size.width, h: size.height }, look.trim, 'trim'),
    rectLine(frame, look.frame, 'frame'),
    ...drawTitleBlock(m, sheet, frame, look),
  ];
  for (const p of drawings) {
    prims.push(...drawingTitle(m, p, look));
    if (!p.content) prims.push(...missing(p, look));
  }
  return { size, frame, paper: { scale: 1, primitives: prims }, drawings };
}
