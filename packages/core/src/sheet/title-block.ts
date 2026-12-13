// Razítko výkresu (návrh výkresových listů 3.6): vestavěné „Razítko CZ“ a „Razítko CZ – studie“ (tabulka buněk,
// title-block-cells.ts) nebo vlastní razítko projektu kreslené 2D kresbou s poli (V3). Razítko je ukotvené do
// pravého dolního rohu rámečku, stejné pro všechny formáty (Rozhodl Code 5). Hodnoty se doplní samy
// z informací o projektu, ze složky a z výkresu (fields.ts, field-text.ts).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { OFFICE_LOGO_KEY } from '../project-info/fields.ts';
import { infoValue } from '../project-info/info.ts';
import { fillFields } from './field-text.ts';
import { sheetFieldValue } from './fields.ts';
import type { Rect } from './formats.ts';
import type { SheetLook } from './look.ts';
import { drawPaperDraft, paperDrafts } from './paper-drafts.ts';
import { anchorAboveLine, anchorBelowLine, fitHeight, TEXT_PAD } from './text-place.ts';
import {
  blockHeight,
  cellBlock,
  cellHeight,
  cellValueWidth,
  CELL_BLOCKS,
  czDate,
  rowTop,
  TITLE_BLOCK_CZ,
  type CellBlock,
} from './title-block-cells.ts';
import type { MmRect, Sheet } from './types.ts';

export { czDate, TITLE_BLOCK_CZ, TITLE_BLOCK_STUDY } from './title-block-cells.ts';

const CZ = cellBlock(TITLE_BLOCK_CZ) as CellBlock;
/** Rozměr výchozího Razítka CZ (180 × 61 mm). */
export const TITLE_BLOCK_SIZE = { w: CZ.width, h: blockHeight(CZ) } as const;

/** Klíče polí výchozího razítka (test: každé pole má hodnotu z projektu nebo výkresu). */
export const TITLE_BLOCK_CZ_FIELDS: readonly string[] = CZ.cells.map((c) => c.field).filter(Boolean);

/** Je razítko vestavěné, nebo vlastní razítko projektu? */
export const isBuiltinBlock = (id: string): boolean => !!cellBlock(id);

/** Existuje razítko (vestavěné nebo v projektu)? */
export const titleBlockExists = (m: Model, id: string): boolean =>
  isBuiltinBlock(id) || !!m.titleBlocks?.[id];

/** Název razítka. */
export function titleBlockName(m: Model, id: string): string {
  return cellBlock(id)?.name ?? m.titleBlocks?.[id]?.name ?? CZ.name;
}

/** Rozměr razítka (mm); neznámé razítko = Razítko CZ. */
export function titleBlockSize(m: Model, id: string): { w: number; h: number } {
  const b = cellBlock(id);
  if (b) return { w: b.width, h: blockHeight(b) };
  const t = m.titleBlocks?.[id];
  return t ? { w: t.width, h: t.height } : TITLE_BLOCK_SIZE;
}

/** Obdélník loga razítka (mm od jeho levého dolního rohu). */
export function titleBlockLogo(m: Model, id: string): MmRect | undefined {
  return cellBlock(id)?.logo ?? m.titleBlocks?.[id]?.logo;
}

/** Obdélník razítka v rámečku (pravý dolní roh, posunutý o `offset`); bez modelu = Razítko CZ. */
export function titleBlockRect(
  frame: Rect,
  size: { w: number; h: number } = TITLE_BLOCK_SIZE,
  offset: Vec2 = { x: 0, y: 0 },
): Rect {
  return { x: frame.x + frame.w - size.w + offset.x, y: frame.y + offset.y, w: size.w, h: size.h };
}

/** Posun razítka od rohu rámečku (vestavěná razítka vždy v rohu). */
export const titleBlockOffset = (m: Model, id: string): Vec2 => m.titleBlocks?.[id]?.offset ?? { x: 0, y: 0 };

/** Platné razítko výkresu (neznámé = Razítko CZ). */
export const sheetBlockId = (m: Model, sheet: Sheet): string =>
  titleBlockExists(m, sheet.titleBlockId) ? sheet.titleBlockId : TITLE_BLOCK_CZ;

/** Obdélník razítka výkresu na papíře (mm). */
export function sheetBlockRect(m: Model, sheet: Sheet, frame: Rect): Rect {
  const id = sheetBlockId(m, sheet);
  return titleBlockRect(frame, titleBlockSize(m, id), titleBlockOffset(m, id));
}

/** Obrázek na papíře (logo kanceláře): obdélník (mm papíru) a data URL; poměr stran drží vykreslení. */
export interface PaperImage {
  readonly rect: Rect;
  readonly src: string;
}

/** Logo kanceláře v razítku výkresu; bez loga v projektu nebo bez obdélníku loga nic. */
export function titleBlockImages(m: Model, blockId: string, origin: Vec2): PaperImage[] {
  const src = infoValue(m, OFFICE_LOGO_KEY);
  const l = titleBlockLogo(m, blockId);
  return src && l ? [{ rect: { x: origin.x + l.x, y: origin.y + l.y, w: l.w, h: l.h }, src }] : [];
}

const src = (role: string) => ({ role });

/** Vestavěné razítko z tabulky buněk: obrys, dělicí čáry, popisy a vyplněné hodnoty (víc řádků = první). */
function drawCells(m: Model, sheet: Sheet, b: CellBlock, r: Rect, look: SheetLook): Primitive[] {
  const top = r.y + r.h;
  const at = (x: number, y: number): Vec2 => ({ x: r.x + x, y: top - y });
  const line = (pts: Vec2[], stroke = look.grid, closed = false): Primitive => ({
    kind: 'line',
    points: pts,
    closed,
    stroke,
    source: src('titleBlock'),
  });
  const text = (p: Vec2, t: string, heightMm: number, bold = false): Primitive => ({
    kind: 'text',
    at: p,
    text: t,
    heightMm,
    angle: 0,
    align: 'left',
    bold,
    color: look.color,
    source: src('titleBlock'),
  });
  const withLogo = !!infoValue(m, OFFICE_LOGO_KEY);
  const out: Primitive[] = [line([at(0, 0), at(r.w, 0), at(r.w, r.h), at(0, r.h)], look.block, true)];
  for (let row = 1; row < b.rows.length; row++) {
    // Dělicí čára řádku jen tam, kde ji nepřekrývá buňka přes víc řádků.
    const y = rowTop(b, row);
    const span = b.cells.find((c) => (c.rows ?? 1) > 1 && c.row < row && c.row + (c.rows ?? 1) > row);
    const x0 = span ? span.x + span.w : 0;
    out.push(line([at(x0, y), at(r.w, y)]));
  }
  for (const c of b.cells) {
    const y0 = rowTop(b, c.row);
    const h = cellHeight(b, c);
    if (c.x > 0) out.push(line([at(c.x, y0), at(c.x, y0 + h)]));
    // Popis pod horní čarou, hodnota nad spodní čarou pole – obojí s odsazením (text-place.ts).
    const lh = look.g.labelHeight;
    if (c.label) out.push(text(at(c.x + 1, y0 - anchorBelowLine(0, lh)), c.label, lh));
    const raw = c.field ? sheetFieldValue(m, sheet, c.field) : '';
    const value = czDate(raw.split('\n')[0] ?? '');
    if (!value) continue;
    const width = cellValueWidth(b, c, TEXT_PAD, withLogo);
    const size = fitHeight(value, c.big ? look.g.bigHeight : look.g.valueHeight, width);
    out.push(text(at(c.x + 1.5, y0 + h - anchorAboveLine(0, size)), value, size, c.big));
  }
  return out;
}

/** Vlastní razítko: jeho 2D kresba posunutá do rámečku, texty s vyplněnými poli. */
function drawCustom(m: Model, sheet: Sheet, id: string, r: Rect, look: SheetLook): Primitive[] {
  return paperDrafts(m, 'titleBlock', id).flatMap((d) => {
    const s = d.shape;
    const text = s.kind === 'text' || s.kind === 'label' ? fillFields(m, sheet, s.text).text : undefined;
    return drawPaperDraft(m, d, look, { x: r.x, y: r.y }, text).map((p) => ({
      ...p,
      source: src('titleBlock'),
    }));
  });
}

/** Kresba razítka výkresu v mm papíru. */
export function drawTitleBlock(m: Model, sheet: Sheet, frame: Rect, look: SheetLook): Primitive[] {
  const id = sheetBlockId(m, sheet);
  const r = sheetBlockRect(m, sheet, frame);
  const b = cellBlock(id);
  return b ? drawCells(m, sheet, b, r, look) : drawCustom(m, sheet, id, r, look);
}

/** Razítka do výběru: vestavěná, pak vlastní razítka projektu podle názvu. */
export function titleBlockChoices(m: Model): { id: string; name: string; builtin: boolean }[] {
  const custom = Object.values(m.titleBlocks ?? {})
    .map((t) => ({ id: t.id, name: t.name, builtin: false }))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  return [...CELL_BLOCKS.map((b) => ({ id: b.key, name: b.name, builtin: true })), ...custom];
}
