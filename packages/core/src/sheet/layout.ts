// Rozložení kreseb na papíře (návrh výkresových listů 3.5, Rozhodl Code 4): bod pohledu `anchor` leží na papíře
// v bodě `at`, obsah se zmenší měřítkem pohledu. Obdélník kresby na papíře (mm) slouží k tažení, přichycení,
// hledání volného místa a titulku. Chybějící pohled má náhradní obdélník (zvýrazněný „chybí pohled“).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Rect } from './formats.ts';
import { frameRect, sheetFrame } from './formats.ts';
import { sourceBox, sourceInfo, type Box } from './source.ts';
import { sheetBlockRect } from './title-block.ts';
import { turnedPoint, unturnedPoint } from './turn.ts';
import type { Sheet, SheetDrawing, SheetSource } from './types.ts';

/** Náhradní velikost kresby chybějícího pohledu (mm na papíře). */
export const MISSING_SIZE = { w: 60, h: 30 } as const;
/** Mezera mezi kresbou a titulkem a mezi kresbami při hledání místa (mm). */
export const TITLE_GAP = 4;
export const PLACE_GAP = 10;

/** Co z kresby určuje převod na papír. */
type PlacedAt = Pick<SheetDrawing, 'anchor' | 'at' | 'rotation'>;

/** Převod bodu kresby pohledu na papír. */
export const toPaper = (d: PlacedAt, scale: number, p: Vec2): Vec2 => {
  const q = turnedPoint(d, p);
  return { x: d.at.x + (q.x - d.anchor.x) / scale, y: d.at.y + (q.y - d.anchor.y) / scale };
};

/** Obdélník kresby na papíře (mm). */
export function drawingRect(m: Model, d: SheetDrawing): Rect {
  const info = sourceInfo(m, d.source);
  const box = info && (d.crop ?? sourceBox(m, d.source));
  if (!info || !box)
    return { x: d.at.x - MISSING_SIZE.w / 2, y: d.at.y - MISSING_SIZE.h / 2, ...MISSING_SIZE };
  const a = toPaper(d, info.scale, box.min);
  const b = toPaper(d, info.scale, box.max);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}

/** Bod papíru (mm) zpět do souřadnic pohledu kresby (ořez úchopy). */
export const fromPaper = (d: PlacedAt, scale: number, p: Vec2): Vec2 =>
  unturnedPoint(d, { x: d.anchor.x + (p.x - d.at.x) * scale, y: d.anchor.y + (p.y - d.at.y) * scale });

/** Střed rozsahu kresby pohledu = výchozí `anchor` nové kresby. */
export function boxCenter(box: Box | null): Vec2 {
  return box ? { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2 } : { x: 0, y: 0 };
}

const overlaps = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Velikost kresby pohledu na papíře (mm). */
export function sourceSize(m: Model, s: SheetSource): { w: number; h: number } {
  const info = sourceInfo(m, s);
  const box = info && sourceBox(m, s);
  if (!info || !box) return MISSING_SIZE;
  return { w: (box.max.x - box.min.x) / info.scale, h: (box.max.y - box.min.y) / info.scale };
}

/**
 * Volné místo pro novou kresbu (3.5): nad razítkem, zleva doprava a shora dolů, s mezerou od ostatních
 * kreseb. Vrátí střed; když se nikam nevejde, střed rámečku.
 */
export function freeSpot(m: Model, sheet: Sheet, size: { w: number; h: number }): Vec2 {
  const frame = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, frame);
  const taken = [block, ...sheet.drawings.map((d) => drawingRect(m, d))];
  const w = size.w + TITLE_GAP * 2;
  const h = size.h + TITLE_GAP * 3;
  const step = 5;
  for (let y = frame.y + frame.h - PLACE_GAP - h; y >= frame.y + PLACE_GAP; y -= step)
    for (let x = frame.x + PLACE_GAP; x + w <= frame.x + frame.w - PLACE_GAP; x += step) {
      const r = { x, y, w, h };
      if (!taken.some((t) => overlaps(r, t, PLACE_GAP / 2)))
        return { x: x + w / 2, y: y + h / 2 + TITLE_GAP };
    }
  return { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2 };
}

/** Některá z kreseb `ids` leží přes jinou, přes razítko, nebo mimo rámeček (nenašla volné místo). */
export function crowded(m: Model, sheet: Sheet, ids: ReadonlySet<string>): boolean {
  const f = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, f);
  const all = sheet.drawings.map((d) => ({ id: d.id, r: drawingRect(m, d) }));
  const inside = (r: Rect) => r.x >= f.x && r.y >= f.y && r.x + r.w <= f.x + f.w && r.y + r.h <= f.y + f.h;
  return all.some(
    ({ id, r }) =>
      ids.has(id) &&
      (!inside(r) || overlaps(r, block, 0) || all.some((o) => o.id !== id && overlaps(r, o.r, 0))),
  );
}
