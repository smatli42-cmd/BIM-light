// Tabulka výkazu v mm papíru: stejné sloupce a řádky jako okno výkazu, s obrázkem ve druhém sloupci (řádek je
// tak vysoký a sloupec tak široký, jak obrázek potřebuje). Dlouhá tabulka se láme do pásů vedle sebe, každý
// má vlastní záhlaví. Šířka sloupce podle nejdelšího textu.
import { maxOf } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable, ScheduleTableRow } from '../schedule/compute.ts';
import { formatCell, type ScheduleField } from '../schedule/fields.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import type { SheetLook } from './look.ts';
import {
  breakRows,
  cellText,
  gridLine,
  head,
  LINE,
  ownStrips,
  PAD,
  PICTURE_PAD,
  ROW,
  STRIP_GAP,
  wideWidth,
  wrapWide,
  type Strip,
} from './schedule-cells.ts';
import { movePrimitive, schedulePicture, type PaperPicture } from './schedule-picture.ts';

/** Sloupec tabulky: pole výkazu, nebo obrázek (`field` chybí). */
interface Column {
  readonly field?: ScheduleField;
  readonly width: number;
}
interface Row {
  readonly kind: ScheduleTableRow['kind'] | 'head';
  /** Texty buněk po řádcích textu, ve sloupcích tabulky. */
  readonly cells: readonly (readonly string[])[];
  readonly height: number;
  readonly picture?: PaperPicture | null;
}

/** Rozvržená tabulka: šířky sloupců, řádky a pásy (tytéž pro kresbu i pro hledání místa na listu). */
export interface TableLayout {
  readonly columns: readonly Column[];
  readonly head: Row;
  readonly rows: readonly Row[];
  readonly strips: readonly Strip[];
  /** Šířka jednoho pásu. */
  readonly width: number;
  readonly look: SheetLook;
}

/** Text buňky; první sloupec bez hodnoty nese popis řádku (Celkem). */
const cellValue = (r: ScheduleTableRow, c: ScheduleField, first: boolean) => {
  const v = r.cells[c.key];
  return first && v === undefined ? (r.label ?? '') : formatCell(c, v);
};

/** Pole a místo pro obrázek (hned za prvním sloupcem) v pořadí na papíře. */
const slots = (t: ScheduleTable): (ScheduleField | null)[] =>
  t.picture ? [...t.columns.slice(0, 1), null, ...t.columns.slice(1)] : [...t.columns];

function rowCells(t: ScheduleTable, r: ScheduleTableRow, h: number): string[][] {
  if (r.kind === 'group') return [[r.label ?? '']];
  return slots(t).map((c, i) => {
    if (!c) return [];
    const s = cellValue(r, c, i === 0);
    return c.wrapMm && s ? wrapWide(s, h, c.wrapMm) : [s];
  });
}

const lineCount = (cells: readonly (readonly string[])[]) => Math.max(1, ...cells.map((c) => c.length));
/** Výška textu buňky o `n` řádcích. */
const textHeight = (n: number, h: number) => h * ROW + (n - 1) * h * LINE;

function makeRow(kind: Row['kind'], cells: string[][], h: number, picture?: PaperPicture | null): Row {
  const text = textHeight(lineCount(cells), h);
  return {
    kind,
    cells,
    height: Math.max(text, picture ? picture.h + 2 * PICTURE_PAD : 0),
    picture: picture ?? null,
  };
}

export function layoutTable(
  m: Model,
  def: ScheduleDef,
  t: ScheduleTable,
  look: SheetLook,
  columnHeight?: number,
): TableLayout {
  const h = look.g.valueHeight;
  const rows = t.rows.map((r) => makeRow(r.kind, rowCells(t, r, h), h, schedulePicture(m, def, r.pictureOf)));
  const picW = maxOf(
    rows.map((r) => r.picture?.w ?? 0),
    12,
  );
  const heads = slots(t).map((c) => (c ? [head(c)] : wrapWide(t.picture ?? '', h, Math.max(picW, 24))));
  const columns = slots(t).map((c, i): Column => {
    const texts = [
      ...(heads[i] ?? []),
      ...rows.flatMap((r) => (r.kind === 'group' ? [] : (r.cells[i] ?? []))),
    ];
    const text = maxOf(texts.map((s) => wideWidth(s, h))) + 2 * PAD * h;
    return { ...(c && { field: c }), width: Math.ceil(c ? text : Math.max(text, picW + 2 * PICTURE_PAD)) };
  });
  const top = makeRow('head', heads, h);
  const max = columnHeight === undefined ? undefined : columnHeight - top.height;
  const strips = breakRows(
    rows.map((r) => r.height),
    max,
    (k) => rows[k]?.kind === 'group',
  );
  return { columns, head: top, rows, strips, width: columns.reduce((s, c) => s + c.width, 0), look };
}

/** Výška pásu i se záhlavím. */
export const tableStripHeight = (l: TableLayout, s: Strip) =>
  l.head.height + l.rows.slice(s.from, s.to).reduce((sum, r) => sum + r.height, 0);

/** Texty a obrázek jednoho řádku; `y` = horní čára řádku, `xs` = svislé čáry. */
function drawRow(l: TableLayout, r: Row, xs: readonly number[], y: number, id: string): Primitive[] {
  const h = l.look.g.valueHeight;
  const pictures = l.columns.some((c) => !c.field);
  const out = r.cells.flatMap((cell, i) => {
    const field = l.columns[i]?.field;
    const right = r.kind !== 'group' && (!!field?.right || (r.kind !== 'head' && !!field?.unit));
    const x = right ? (xs[i + 1] ?? 0) - PAD * h : (xs[i] ?? 0) + PAD * h;
    // V tabulce s obrázky stojí text na střed výšky řádku, jinak od horní čáry.
    const drop = pictures ? (r.height - textHeight(cell.length || 1, h)) / 2 : 0;
    return cell.flatMap((text, n) => {
      const at = { x, y: y - drop - (h * ROW) / 2 - n * h * LINE };
      return text
        ? [cellText({ ...at, text, bold: r.kind !== 'item' || !!field?.bold, right }, l.look, id)]
        : [];
    });
  });
  const slot = l.columns.findIndex((c) => !c.field);
  if (!r.picture || slot < 0) return out;
  const x0 = (xs[slot] ?? 0) + ((l.columns[slot]?.width ?? 0) - r.picture.w) / 2;
  const y0 = y - (r.height + r.picture.h) / 2;
  return [
    ...out,
    ...r.picture.primitives.map((p) => movePrimitive(p, (q) => ({ x: q.x + x0, y: q.y + y0 }))),
  ];
}

/** Čáry pásu: `ys` = vodorovné shora dolů; záhlaví skupiny je jedna buňka přes celou šířku. */
function drawGrid(
  rows: readonly Row[],
  xs: number[],
  ys: number[],
  look: SheetLook,
  id: string,
): Primitive[] {
  const [left, right, bottom] = [xs[0] ?? 0, xs.at(-1) ?? 0, ys.at(-1) ?? 0];
  const out = ys.map((y, k) => gridLine([left, y], [right, y], k <= 1 ? look.block : look.grid, id));
  out.push(gridLine([left, 0], [left, bottom], look.block, id));
  out.push(gridLine([right, 0], [right, bottom], look.block, id));
  rows.forEach((r, k) => {
    if (r.kind === 'group') return;
    for (const x of xs.slice(1, -1)) out.push(gridLine([x, ys[k] ?? 0], [x, ys[k + 1] ?? 0], look.grid, id));
  });
  return out;
}

/** Kresba pásů tabulky vedle sebe; levý horní roh v 0,0. */
export function drawTable(
  l: TableLayout,
  id: string,
  part?: Strip,
): { primitives: Primitive[]; width: number; bottom: number } {
  const own = ownStrips(l.strips, part);
  let bottom = 0;
  const primitives = own.flatMap((s, i) => {
    const x0 = i * (l.width + STRIP_GAP);
    const xs = l.columns.reduce<number[]>((a, c) => [...a, (a.at(-1) ?? 0) + c.width], [x0]);
    const rows = [l.head, ...l.rows.slice(s.from, s.to)];
    const ys = rows.reduce<number[]>((a, r) => [...a, (a.at(-1) ?? 0) - r.height], [0]);
    bottom = Math.min(bottom, ys.at(-1) ?? 0);
    const texts = rows.flatMap((r, k) => drawRow(l, r, xs, ys[k] ?? 0, id));
    return [...texts, ...drawGrid(rows, xs, ys, l.look, id)];
  });
  return { primitives, width: own.length * (l.width + STRIP_GAP) - STRIP_GAP, bottom };
}
