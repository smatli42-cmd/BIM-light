// Rozvržení tabulky výkazu na papíře podle stylu tabulky (table-style): texty buněk po řádcích textu, šířky sloupců,
// výšky řádků a pásy. Šířku dá styl, nebo nejdelší text; výška řádku ve stylu je nejmenší, delší text nebo obrázek
// řádek zvětší. Kreslí schedule-table-drawing.ts.
import { maxOf } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable, ScheduleTableRow } from '../schedule/compute.ts';
import { formatCell, type ScheduleField } from '../schedule/fields.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { longestWord, tableTextWidth, wrapTableText } from '../table-style/measure.ts';
import { columnLook, scheduleStyle } from '../table-style/resolve.ts';
import { DEFAULT_TABLE_STYLE } from '../table-style/presets.ts';
import {
  PICTURE_COLUMN,
  type TableColumnLook,
  type TablePart,
  type TablePartLook,
  type TableRowKind,
  type TableStyle,
} from '../table-style/types.ts';
import type { SheetLook } from './look.ts';
import { breakRows, head, PICTURE_PAD, ROW, type Strip } from './schedule-cells.ts';
import { schedulePicture, type PaperPicture } from './schedule-picture.ts';

/** Sloupec tabulky: pole výkazu, nebo obrázek (`field` chybí). */
export interface Column {
  readonly field?: ScheduleField;
  /** Klíč sloupce ve stylu (pole, nebo `PICTURE_COLUMN`). */
  readonly key: string;
  readonly look: TableColumnLook;
  readonly width: number;
  /** Užší být nemůže (obrázek); 0 = bez omezení. */
  readonly least: number;
}
export interface Row {
  readonly kind: ScheduleTableRow['kind'] | 'head';
  /** Texty buněk po řádcích textu, ve sloupcích tabulky. */
  readonly cells: readonly (readonly string[])[];
  readonly height: number;
  readonly picture?: PaperPicture | null;
  /** Každý druhý řádek (podbarvení); po nadpisu skupiny se počítá znovu. */
  readonly odd: boolean;
}

/** Rozvržená tabulka: šířky sloupců, řádky a pásy (tytéž pro kresbu i pro hledání místa na listu). */
export interface TableLayout {
  readonly columns: readonly Column[];
  readonly head: Row;
  readonly rows: readonly Row[];
  readonly strips: readonly Strip[];
  /** Šířka jednoho pásu. */
  readonly width: number;
  readonly style: TableStyle;
  readonly look: SheetLook;
}

/** Druh řádku, podle kterého má řádek výšku. */
export const rowKind = (kind: Row['kind']): TableRowKind =>
  kind === 'head' || kind === 'group' ? kind : kind === 'item' ? 'row' : 'total';

/** Část tabulky, podle které se píše buňka; první sloupec řádků je boční sloupec. */
export const cellPart = (kind: Row['kind'], i: number): TablePart =>
  kind === 'item' ? (i === 0 ? 'side' : 'row') : rowKind(kind);

/** Písmo buňky: část tabulky; pole s tučnými hodnotami (označení ve výpisu) zůstane tučné. */
export function cellLook(s: TableStyle, kind: Row['kind'], i: number, field?: ScheduleField): TablePartLook {
  const p = s.parts[cellPart(kind, i)];
  return kind === 'item' && field?.bold && !p.bold ? { ...p, bold: true } : p;
}

/** Text buňky; první sloupec bez hodnoty nese popis řádku (Celkem). */
const cellValue = (r: ScheduleTableRow, c: ScheduleField, first: boolean) => {
  const v = r.cells[c.key];
  return first && v === undefined ? (r.label ?? '') : formatCell(c, v);
};

/** Pole a místo pro obrázek (hned za prvním sloupcem) v pořadí na papíře. */
const slots = (t: ScheduleTable): (ScheduleField | null)[] =>
  t.picture ? [...t.columns.slice(0, 1), null, ...t.columns.slice(1)] : [...t.columns];

type Slot = Omit<Column, 'width' | 'least'>;

/**
 * Předložka drží se slovem za sebou jen u tabulky se stylem nebo s vlastní šířkou sloupce; výkaz bez stylu se láme
 * jako dosud.
 */
const gluesIn = (s: TableStyle) =>
  s.id !== DEFAULT_TABLE_STYLE || Object.values(s.columns).some((c) => c.width !== null);

/** Jakou část okraje buňky smí zabrat předložka se slovem; zbytek drží text od čáry. */
const MARGIN_SHARE = 0.8;

/** Buňka po řádcích textu: pevná šířka sloupce láme i dlouhá slova, `wrapMm` pole jen mezi slovy. */
function cellLines(s: TableStyle, kind: Row['kind'], c: Slot, i: number, text: string): string[] {
  const p = cellLook(s, kind, i, c.field);
  const fixed = c.look.width;
  if (!text || (fixed === null && !c.field?.wrapMm)) return [text];
  const glue = gluesIn(s);
  const slack = s.pad * MARGIN_SHARE;
  if (fixed !== null)
    return wrapTableText(p, text, Math.max(1, fixed - 2 * s.pad), { split: true, glue, slack });
  return kind === 'head' ? [text] : wrapTableText(p, text, c.field?.wrapMm ?? 0, { split: false, glue });
}

/** Výška textu buňky o `n` řádcích i s odsazením od čar. */
export const textHeight = (s: TableStyle, p: TablePartLook, n: number) =>
  p.size * ROW + (n - 1) * p.size * s.leading;

function makeRow(
  s: TableStyle,
  kind: Row['kind'],
  cells: string[][],
  more: { picture?: PaperPicture | null; odd?: boolean; fields?: readonly Slot[] } = {},
): Row {
  const texts = cells.map((c, i) =>
    textHeight(s, cellLook(s, kind, i, more.fields?.[i]?.field), Math.max(1, c.length)),
  );
  const pic = more.picture;
  return {
    kind,
    cells,
    height: Math.max(s.heights[rowKind(kind)], ...texts, pic ? pic.h + 2 * PICTURE_PAD : 0),
    picture: pic ?? null,
    odd: !!more.odd,
  };
}

type PictureOf = (r: ScheduleTableRow) => PaperPicture | null;

/** Řádky tabulky s obrázky; nadpis skupiny je jedna buňka. */
function bodyRows(t: ScheduleTable, s: TableStyle, columns: readonly Slot[], pictureOf: PictureOf): Row[] {
  let n = 0;
  return t.rows.map((r) => {
    n = r.kind === 'item' ? n + 1 : 0;
    const cells =
      r.kind === 'group'
        ? [[r.label ?? '']]
        : columns.map((c, i) => (c.field ? cellLines(s, r.kind, c, i, cellValue(r, c.field, i === 0)) : []));
    const picture = pictureOf(r);
    return makeRow(s, r.kind, cells, { picture, odd: n > 0 && n % 2 === 0, fields: columns });
  });
}

/** Nadpis skupiny v tabulce se zadanými šířkami se zalomí na šířku tabulky; jinak je na jednom řádku. */
function wrapGroups(s: TableStyle, rows: readonly Row[], columns: readonly Column[]): readonly Row[] {
  if (columns.every((c) => c.look.width === null)) return rows;
  const room = Math.max(1, columns.reduce((sum, c) => sum + c.width, 0) - 2 * s.pad);
  return rows.map((r) =>
    r.kind === 'group'
      ? makeRow(s, r.kind, [
          wrapTableText(s.parts.group, r.cells[0]?.[0] ?? '', room, { split: true, glue: true }),
        ])
      : r,
  );
}

/** Nejmenší šířka sloupce: obrázek se nezmenšuje. */
const leastWidth = (c: Slot, picW: number) => (c.field ? 0 : picW + 2 * PICTURE_PAD);

/** Šířka sloupce: ze stylu (obrázek se nezmenšuje), jinak podle nejdelšího textu. */
function columnWidth(s: TableStyle, c: Slot, i: number, all: readonly Row[], picW: number): number {
  const least = leastWidth(c, picW);
  if (c.look.width !== null) return Math.max(c.look.width, least);
  const width = (r: Row) => {
    if (r.kind === 'group') return 0;
    const p = cellLook(s, r.kind, i, c.field);
    return maxOf((r.cells[i] ?? []).map((x) => tableTextWidth(p, x)));
  };
  return Math.ceil(Math.max(maxOf(all.map(width)) + 2 * s.pad, least));
}

/** Tabulka výkazu `def` na papíře. */
export const layoutTable = (
  m: Model,
  def: ScheduleDef,
  t: ScheduleTable,
  look: SheetLook,
  columnHeight?: number,
): TableLayout =>
  layoutStyled(scheduleStyle(m, def), def.source, t, look, {
    pictureOf: (r) => schedulePicture(m, def, r.pictureOf),
    ...(columnHeight !== undefined && { columnHeight }),
  });

/** Tabulka stylem `s`; `source` = druh výkazu (šířky sloupců ve stylu). */
export function layoutStyled(
  s: TableStyle,
  source: string,
  t: ScheduleTable,
  look: SheetLook,
  o: { pictureOf?: PictureOf; columnHeight?: number } = {},
): TableLayout {
  const fields = slots(t).map((f): Slot => {
    const key = f?.key ?? PICTURE_COLUMN;
    return { key, look: columnLook(s, source, key), ...(f && { field: f }) };
  });
  const body = bodyRows(t, s, fields, o.pictureOf ?? (() => null));
  const picW = maxOf(
    body.map((r) => r.picture?.w ?? 0),
    12,
  );
  const heads = fields.map((c, i) => {
    if (c.field) return cellLines(s, 'head', c, i, head(c.field));
    const room = Math.max(picW, 24, (c.look.width ?? 0) - 2 * s.pad);
    return wrapTableText(s.parts.head, t.picture ?? '', room, { split: false, glue: gluesIn(s) });
  });
  const top = makeRow(s, 'head', heads);
  const columns = fields.map((c, i): Column => {
    const width = columnWidth(s, c, i, [top, ...body], picW);
    return { ...c, width, least: leastWidth(c, picW) };
  });
  const rows = wrapGroups(s, body, columns);
  const strips = breakRows(
    rows.map((r) => r.height),
    o.columnHeight === undefined ? undefined : o.columnHeight - top.height,
    (k) => rows[k]?.kind === 'group',
  );
  const width = columns.reduce((sum, c) => sum + c.width, 0);
  return { columns, head: top, rows, strips, width, style: s, look };
}

/** Nejmenší šířky sloupců, při kterých se žádné slovo nedělí (i nadpis; obrázek = null). */
export const wordWidths = (l: TableLayout, t: ScheduleTable): (number | null)[] =>
  l.columns.map(({ field }, i) => {
    if (!field) return null;
    const cell = (r: ScheduleTableRow) =>
      r.kind === 'group' ? 0 : longestWord(cellLook(l.style, r.kind, i, field), cellValue(r, field, i === 0));
    const widest = maxOf([longestWord(l.style.parts.head, head(field)), ...t.rows.map(cell)]);
    return widest + 2 * l.style.pad;
  });

/** Výška pásu i se záhlavím. */
export const tableStripHeight = (l: TableLayout, s: Strip) =>
  l.head.height + l.rows.slice(s.from, s.to).reduce((sum, r) => sum + r.height, 0);
