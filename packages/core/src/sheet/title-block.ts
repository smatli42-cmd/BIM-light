// Výchozí „Razítko CZ“ (návrh výkresových listů 3.6): obvyklá česká rozpiska ukotvená do pravého dolního rohu
// rámečku, stejná pro všechny formáty (Rozhodl Code 5). Rozvržení je tabulka buněk (data); hodnoty se doplní
// samy z informací o projektu, ze složky a z výkresu (fields.ts). Vlastní razítko kreslené v programu je V3.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { sheetFieldValue } from './fields.ts';
import type { Rect } from './formats.ts';
import type { SheetLook } from './look.ts';
import { anchorAboveLine, anchorBelowLine, fitHeight, TEXT_PAD } from './text-place.ts';
import type { Sheet } from './types.ts';

export const TITLE_BLOCK_CZ = 'cz';

/** Buňka razítka: řádek shora, x a šířka v mm, popis a klíč pole (prázdný = jen místo, např. podpis). */
interface Cell {
  readonly row: number;
  readonly x: number;
  readonly w: number;
  readonly label: string;
  readonly field: string;
  /** Hlavní hodnota (název a číslo výkresu) větším písmem. */
  readonly big?: boolean;
}

/** Výšky řádků shora (mm); šířka razítka 180 mm (A4 na výšku bez okrajů). */
const ROWS = [14, 9, 9, 9, 13, 7];
export const TITLE_BLOCK_SIZE = { w: 180, h: ROWS.reduce((a, b) => a + b, 0) } as const;

const CELLS: readonly Cell[] = [
  { row: 0, x: 0, w: 90, label: 'Zpracovatel', field: 'officeName' },
  { row: 0, x: 90, w: 45, label: 'Hlavní projektant', field: 'chiefDesigner' },
  { row: 0, x: 135, w: 45, label: 'Podpis, autorizační razítko', field: '' },
  { row: 1, x: 0, w: 45, label: 'Vypracoval', field: 'drawnBy' },
  { row: 1, x: 45, w: 45, label: 'Kontroloval', field: 'checkedBy' },
  { row: 1, x: 90, w: 45, label: 'Číslo autorizace ČKA', field: 'authorizationNumber' },
  { row: 1, x: 135, w: 45, label: 'Číslo zakázky', field: 'jobNumber' },
  { row: 2, x: 0, w: 90, label: 'Investor', field: 'clientName' },
  { row: 2, x: 90, w: 90, label: 'Místo stavby', field: 'site' },
  { row: 3, x: 0, w: 90, label: 'Stavba', field: 'projectName' },
  { row: 3, x: 90, w: 30, label: 'Stupeň', field: 'stage' },
  { row: 3, x: 120, w: 30, label: 'Datum', field: 'issueDate' },
  { row: 3, x: 150, w: 30, label: 'Změna', field: 'revision' },
  { row: 4, x: 0, w: 90, label: 'Název výkresu', field: 'sheetName', big: true },
  { row: 4, x: 90, w: 45, label: 'Číslo výkresu', field: 'sheetNumber', big: true },
  { row: 4, x: 135, w: 22.5, label: 'Měřítko', field: 'sheetScale' },
  { row: 4, x: 157.5, w: 22.5, label: 'Formát', field: 'sheetFormat' },
  { row: 5, x: 0, w: 90, label: 'Část', field: 'part' },
  { row: 5, x: 90, w: 45, label: 'Výkres', field: 'sheetOf' },
  { row: 5, x: 135, w: 45, label: 'Status', field: 'status' },
];

/** Klíče polí výchozího razítka (test: každé pole má hodnotu z projektu nebo výkresu). */
export const TITLE_BLOCK_CZ_FIELDS: readonly string[] = CELLS.map((c) => c.field).filter(Boolean);

/** Datum ISO (2026-12-11) do razítka česky (11. 12. 2026); jiný text beze změny. */
export function czDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : v;
}

/** Obdélník razítka v rámečku (pravý dolní roh). */
export function titleBlockRect(frame: Rect): Rect {
  const { w, h } = TITLE_BLOCK_SIZE;
  return { x: frame.x + frame.w - w, y: frame.y, w, h };
}

const rowTop = (row: number) => ROWS.slice(0, row).reduce((a, b) => a + b, 0);
const src = (role: string) => ({ role });

/** Kresba razítka v mm papíru: obrys, dělicí čáry, popisy a vyplněné hodnoty (víc řádků = první řádek). */
export function drawTitleBlock(m: Model, sheet: Sheet, frame: Rect, look: SheetLook): Primitive[] {
  const r = titleBlockRect(frame);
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
  const out: Primitive[] = [line([at(0, 0), at(r.w, 0), at(r.w, r.h), at(0, r.h)], look.block, true)];
  for (let row = 1; row < ROWS.length; row++) out.push(line([at(0, rowTop(row)), at(r.w, rowTop(row))]));
  for (const c of CELLS) {
    const y0 = rowTop(c.row);
    const h = ROWS[c.row] ?? 0;
    if (c.x > 0) out.push(line([at(c.x, y0), at(c.x, y0 + h)]));
    // Popis pod horní čarou, hodnota nad spodní čarou pole – obojí s odsazením (text-place.ts).
    const lh = look.g.labelHeight;
    out.push(text(at(c.x + 1, y0 - anchorBelowLine(0, lh)), c.label, lh));
    const raw = c.field ? sheetFieldValue(m, sheet, c.field) : '';
    const value = czDate(raw.split('\n')[0] ?? '');
    if (!value) continue;
    const size = fitHeight(value, c.big ? look.g.bigHeight : look.g.valueHeight, c.w - 1.5 - TEXT_PAD);
    out.push(text(at(c.x + 1.5, y0 + h - anchorAboveLine(0, size)), value, size, c.big));
  }
  return out;
}
