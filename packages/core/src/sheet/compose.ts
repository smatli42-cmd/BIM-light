// Složení výkresu (návrh výkresových listů 3.5–3.7): papír, ořez, rámeček a razítko jako kresba v mm papíru
// (měřítko 1), 2D kresba výkresu (texty, čáry; V3) + kresby pohledů, každá ve svém měřítku s převodem na
// papír a ořezem na rozsah pohledu.
// Vykreslení (canvas, později PDF) jen kreslí: list zná jádro celý (základy 4, 22).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sheetsOf } from './folders.ts';
import { frameRect, paperSize, sheetFrame, type Rect, type Size } from './formats.ts';
import { drawingRect, MISSING_SIZE } from './layout.ts';
import { sheetLook, type SheetLook } from './look.ts';
import { drawPaperDraft, paperDrafts, paperEffect } from './paper-drafts.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { drawSheetSymbols } from '../symbol/draw.ts';
import { withoutOwnCredit } from './site-sheet.ts';
import { sourceDrawing, sourceFailed, sourceInfo, sourcePending } from './source.ts';
import {
  drawTitleBlock,
  sheetBlockId,
  sheetBlockRect,
  titleBlockImages,
  type PaperImage,
} from './title-block.ts';
import { fillBox, partText } from './schedule-table-drawing.ts';
import type { TablePartLook } from '../table-style/types.ts';
import { drawingNumbers, placedTitle, type TitleLayout } from './title.ts';
import { turnedDrawing } from './turn.ts';
import type { Sheet, SheetDrawing } from './types.ts';

/** Kresba pohledu na listu: primitiva v souřadnicích pohledu + převod na papír a ořez (mm papíru). */
export interface PlacedDrawing {
  readonly drawing: SheetDrawing;
  /** null = pohled chybí (náhradní obdélník je v `paper`). */
  readonly content: Drawing | null;
  readonly scale: number;
  /** Kresba se právě dopočítává (3D pohled ve webu). */
  readonly pending: boolean;
  /** Výpočet kresby skončil chybou, vidět je poslední povedená. */
  readonly failed: boolean;
  readonly rect: Rect;
  /** Číslo kresby v titulku (1, 2…); 0 = nečísluje se. */
  readonly index: number;
  /** Titulek kresby (rozložení na papíře); null = skrytý. */
  readonly title: TitleLayout | null;
}

export interface ComposedSheet {
  readonly size: Size;
  readonly frame: Rect;
  /** Rámeček, razítko, titulky a značky chybějících pohledů v mm papíru (měřítko 1). */
  readonly paper: Drawing;
  readonly drawings: readonly PlacedDrawing[];
  /** Obrázky na papíře (logo kanceláře v razítku, V3). */
  readonly images: readonly PaperImage[];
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

/** Titulek kresby (text s poli na čáře; 3.5, sheet/title.ts); skrytý = nic. */
export const drawingTitle = (p: PlacedDrawing, look: SheetLook): Primitive[] =>
  p.title ? titlePrimitives(p.title, look, p.drawing.id) : [];

/** Název tabulky písmem ze stylu, bez čáry pod ním. */
function partTitle(t: TitleLayout, p: TablePartLook, look: SheetLook, id: Id): Primitive[] {
  const source = src('drawingTitle', id);
  const at = { ...t.at, text: t.text, align: t.align, plain: !!p.fill };
  const b = t.back;
  return [
    ...(p.fill && b ? [fillBox([b.x, b.y + b.h], [b.x + b.w, b.y], p.fill, source)] : []),
    ...(t.text ? [partText({ ...p, size: t.h }, at, look.color, source)] : []),
  ];
}

export function titlePrimitives(t: TitleLayout, look: SheetLook, id: Id): Primitive[] {
  if (t.part) return partTitle(t, t.part, look, id);
  const label: Primitive = {
    kind: 'text',
    at: t.at,
    text: t.text,
    heightMm: t.h,
    angle: 0,
    align: t.align,
    bold: true,
    color: look.color,
    source: src('drawingTitle', id),
  };
  const line: Primitive = {
    kind: 'line',
    points: [...t.line],
    closed: false,
    stroke: look.grid,
    source: src('drawingTitle', id),
  };
  return t.text ? [label, line] : [line];
}

/** Značka chybějícího pohledu (kresba zůstane, pohled zmizel; 3.5). */
function missing(p: PlacedDrawing, look: SheetLook): Primitive[] {
  const r = p.rect;
  const at = { x: r.x + 2, y: r.y + r.h / 2 };
  return [
    rectLine(r, look.grid, 'missingView', p.drawing.id),
    text(
      at,
      p.failed ? 'kresbu se nepodařilo spočítat' : 'chybí pohled',
      look.g.valueHeight,
      look,
      'missingView',
    ),
  ];
}

/** Kresba, jejíž výpočet spadl: výkres se složí bez ní, na jejím místě je náhradní obdélník. */
const brokenDrawing = (d: SheetDrawing, index: number): PlacedDrawing => ({
  drawing: d,
  content: null,
  pending: false,
  failed: true,
  scale: 1,
  rect: { x: d.at.x - MISSING_SIZE.w / 2, y: d.at.y - MISSING_SIZE.h / 2, ...MISSING_SIZE },
  index,
  title: null,
});

function placeDrawing(
  m: Model,
  sheet: Sheet,
  look: SheetLook,
  d: SheetDrawing,
  index: number,
): PlacedDrawing {
  const rect = drawingRect(m, d);
  const content = sourceDrawing(m, d.source);
  return {
    drawing: d,
    content: content && turnedDrawing(d, content),
    pending: sourcePending(m, d.source),
    failed: sourceFailed(m, d.source),
    scale: sourceInfo(m, d.source)?.scale ?? 1,
    rect,
    index,
    title: placedTitle(m, sheet, look, d, index),
  };
}

/** Razítko stojí nad kresbou, která pod něj zasahuje (situace přes celý list): zakryje ji barvou papíru. */
function blockCover(b: Rect, drawings: readonly PlacedDrawing[]): Primitive[] {
  const under = drawings.some(
    ({ rect: r }) => r.x < b.x + b.w - 1 && r.x + r.w > b.x + 1 && r.y < b.y + b.h - 1 && r.y + r.h > b.y + 1,
  );
  const [x1, y1] = [b.x + b.w, b.y + b.h];
  const polygon = [{ x: b.x, y: b.y }, { x: x1, y: b.y }, { x: x1, y: y1 }, { x: b.x, y: y1 }]; // prettier-ignore
  const source = src(SYMBOL_MASK_ROLE);
  return under ? [{ kind: 'fill', polygon, color: MASK_COLOR, transparency: 0, source }] : [];
}

/**
 * Složený výkres; neexistující výkres = null. S `onError` (export) chyba jedné kresby nezruší výkres: nahlásí se
 * a kresbu nahradí obdélník.
 */
export function composeSheet(
  m: Model,
  sheetId: Id,
  onError?: (d: SheetDrawing, error: unknown) => void,
): ComposedSheet | null {
  const sheet: Sheet | undefined = sheetsOf(m)[sheetId];
  if (!sheet) return null;
  const look = sheetLook(m.display);
  const size = paperSize(sheet.format);
  const fr = sheetFrame(sheet);
  const frame = frameRect(sheet.format, fr);
  const numbers = drawingNumbers(m, sheet);
  const placed = sheet.drawings.map((d, i) => {
    const index = numbers[i] ?? 0;
    try {
      return placeDrawing(m, sheet, look, d, index);
    } catch (e) {
      if (!onError) throw e;
      onError(d, e);
      return brokenDrawing(d, index);
    }
  });
  const block = sheetBlockRect(m, sheet, frame);
  const drawings = placed.map((p) => withoutOwnCredit(m, sheet, p, { all: placed, size, block }));
  const prims: Primitive[] = [
    ...(fr.trimMarks ? [rectLine({ x: 0, y: 0, w: size.width, h: size.height }, look.trim, 'trim')] : []),
    ...(fr.hidden ? [] : [rectLine(frame, fr.pen ? { ...look.frame, pen: fr.pen } : look.frame, 'frame')]),
    ...blockCover(block, drawings),
    ...drawTitleBlock(m, sheet, frame, look),
    ...drawSheetSymbols(m, sheetId, (d) => paperEffect(m, d, look)),
    ...paperDrafts(m, 'sheet', sheetId).flatMap((d) => drawPaperDraft(m, d, look, { x: 0, y: 0 })),
  ];
  for (const p of drawings) {
    prims.push(...drawingTitle(p, look));
    if (!p.content) prims.push(...missing(p, look));
  }
  const images = titleBlockImages(m, sheetBlockId(m, sheet), { x: block.x, y: block.y });
  return { size, frame, paper: { scale: 1, primitives: prims }, drawings, images };
}
