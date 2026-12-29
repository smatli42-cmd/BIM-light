// Karty výkazu v mm papíru (podoba „karty“, jak bývá ve výpisech oken a dveří): jeden řádek výkazu = jedna karta –
// nahoře označení a počet, pod nimi obrázek v měřítku výkazu, pod ním údaje. Karty jsou stejně široké a v jedné
// řadě mají stejné údaje ve stejné výšce, takže se dají porovnat.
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
  wideWidth,
  wrapWide,
  type Strip,
} from './schedule-cells.ts';
import { movePrimitive, schedulePicture, type PaperPicture } from './schedule-picture.ts';

/** Karet v řadě, když to list neurčí, a nejmenší šířka karty (mm papíru). */
export const CARDS_PER_ROW = 4;
const CARD_MIN = 75;
/** Mezera mezi kartami (mm papíru). */
export const CARD_GAP = 5;

/** Karta: označení, počet, obrázek a údaje po řádcích textu (v pořadí `fields`). */
export interface Card {
  readonly title: string;
  readonly count: string;
  readonly picture: PaperPicture | null;
  readonly values: readonly (readonly string[])[];
}
interface CardRow {
  readonly cards: readonly Card[];
  readonly pictureH: number;
  /** Výšky údajů, společné pro celou řadu. */
  readonly rows: readonly number[];
  readonly height: number;
}
export interface CardsLayout {
  readonly fields: readonly ScheduleField[];
  readonly rows: readonly CardRow[];
  readonly strips: readonly Strip[];
  readonly width: number;
  readonly labelW: number;
  readonly titleH: number;
  readonly caption: string;
  readonly total: string;
  readonly look: SheetLook;
}

const COUNT = 'count';
/** Pole v údajích karty: bez označení (nadpis) a počtu (vpravo nahoře). */
export const cardFields = (t: ScheduleTable) => t.columns.filter((c, i) => i > 0 && c.key !== COUNT);

/** Nadpis a počet karty. */
export function cardHead(t: ScheduleTable, r: ScheduleTableRow): { title: string; count: string } {
  const [first] = t.columns;
  const count = t.columns.find((c) => c.key === COUNT);
  return {
    title: first ? formatCell(first, r.cells[first.key]) : '',
    count: count && count !== first ? `${formatCell(count, r.cells[COUNT])} ks` : '',
  };
}

/** Součty pod kartami („Celkem: Počet 14 ks“). */
export function cardsTotal(t: ScheduleTable): string {
  const r = t.rows.find((x) => x.kind === 'total');
  if (!r) return '';
  const sums = t.columns.filter((c) => c.sum && r.cells[c.key] !== undefined);
  const sum = (c: ScheduleField) => {
    const v = formatCell(c, r.cells[c.key]);
    // „Ks“ ve výpisu je nadpis i jednotka.
    return c.unit
      ? `${c.label.toLocaleLowerCase('cs')} ${v} ${c.unit}`
      : `${v} ${c.label.toLocaleLowerCase('cs')}`;
  };
  return `Celkem: ${sums.map(sum).join(', ')}`;
}

function cardRow(cards: readonly Card[], fields: number, titleH: number, h: number): CardRow {
  const pictureH = Math.max(0, ...cards.map((c) => c.picture?.h ?? 0));
  const rows = Array.from({ length: fields }, (_, i) => {
    const lines = Math.max(1, ...cards.map((c) => c.values[i]?.length ?? 1));
    return h * ROW + (lines - 1) * h * LINE;
  });
  const area = pictureH ? pictureH + 2 * PICTURE_PAD + h * ROW : 0;
  return { cards, pictureH: area, rows, height: titleH + area + rows.reduce((s, x) => s + x, 0) };
}

export function layoutCards(
  m: Model,
  def: ScheduleDef,
  t: ScheduleTable,
  look: SheetLook,
  perRow = CARDS_PER_ROW,
): CardsLayout {
  const h = look.g.valueHeight;
  const fields = cardFields(t);
  const items = t.rows.filter((r) => r.kind === 'item');
  const pictures = items.map((r) => schedulePicture(m, def, r.pictureOf));
  const labelW = Math.ceil(Math.max(0, ...fields.map((c) => wideWidth(head(c), h))) + 2 * PAD * h);
  const width = Math.ceil(
    maxOf(
      pictures.map((p) => (p?.w ?? 0) + 2 * PICTURE_PAD),
      Math.max(CARD_MIN, labelW + 40),
    ),
  );
  const cards = items.map((r, i): Card => ({
    ...cardHead(t, r),
    picture: pictures[i] ?? null,
    values: fields.map((c) => wrapWide(formatCell(c, r.cells[c.key]), h, width - labelW - 2 * PAD * h)),
  }));
  const titleH = look.g.bigHeight * ROW;
  const rows: CardRow[] = [];
  for (let i = 0; i < cards.length; i += perRow)
    rows.push(cardRow(cards.slice(i, i + perRow), fields.length, titleH, h));
  // Každá řada karet je jeden pás.
  const strips = breakRows(
    rows.map((r) => r.height),
    0,
  );
  return {
    fields,
    rows,
    strips,
    width,
    labelW,
    titleH,
    caption: t.picture ?? '',
    total: cardsTotal(t),
    look,
  };
}

/** Obsah jedné karty; `x`, `y` = levý horní roh. */
function drawCard(l: CardsLayout, row: CardRow, c: Card, x: number, y: number, id: string): Primitive[] {
  const { look, width } = l;
  const [h, big] = [look.g.valueHeight, look.g.bigHeight];
  const [left, right] = [x + PAD * h, x + width - PAD * h];
  const titleY = y - l.titleH / 2;
  const out = [cellText({ x: left, y: titleY, text: c.title, bold: true, right: false, h: big }, look, id)];
  if (c.count) out.push(cellText({ x: right, y: titleY, text: c.count, bold: true, right: true }, look, id));
  const picTop = y - l.titleH;
  if (row.pictureH) {
    const small = look.g.labelHeight;
    const text = { text: l.caption, bold: false, right: false, h: small };
    out.push(cellText({ x: left, y: picTop - (h * ROW) / 2, ...text }, look, id));
  }
  if (c.picture) {
    const x0 = x + (width - c.picture.w) / 2;
    // Obrázky v řadě stojí na společné čáře, ať jdou porovnat výšky.
    const y0 = picTop - row.pictureH + PICTURE_PAD;
    out.push(...c.picture.primitives.map((p) => movePrimitive(p, (q) => ({ x: q.x + x0, y: q.y + y0 }))));
  }
  let top = picTop - row.pictureH;
  l.fields.forEach((f, i) => {
    const y1 = top - (h * ROW) / 2;
    out.push(cellText({ x: left, y: y1, text: head(f), bold: false, right: false }, look, id));
    c.values[i]?.forEach((text, n) => {
      const at = { x: x + l.labelW + PAD * h, y: y1 - n * h * LINE };
      if (text) out.push(cellText({ ...at, text, bold: i === 0, right: false }, look, id));
    });
    out.push(gridLine([x, top], [x + width, top], look.grid, id));
    top -= row.rows[i] ?? 0;
  });
  if (row.pictureH) out.push(gridLine([x, picTop], [x + width, picTop], look.grid, id));
  const labels = [x + l.labelW, picTop - row.pictureH] as const;
  if (l.fields.length) out.push(gridLine(labels, [labels[0], y - row.height], look.grid, id));
  return [...out, ...frame(x, y, width, row.height, look, id)];
}

const frame = (x: number, y: number, w: number, h: number, look: SheetLook, id: string): Primitive[] => [
  gridLine([x, y], [x + w, y], look.block, id),
  gridLine([x, y - h], [x + w, y - h], look.block, id),
  gridLine([x, y], [x, y - h], look.block, id),
  gridLine([x + w, y], [x + w, y - h], look.block, id),
];

/** Kresba řad karet pod sebou; levý horní roh v 0,0. Součet patří pod poslední řadu. */
export function drawCards(
  l: CardsLayout,
  id: string,
  part?: Strip,
): { primitives: Primitive[]; width: number; bottom: number } {
  const own = ownStrips(l.strips, part);
  const primitives: Primitive[] = [];
  let [y, count] = [0, 0];
  for (const s of own) {
    const row = l.rows[s.from];
    if (!row) continue;
    const top = y;
    row.cards.forEach((c, i) => primitives.push(...drawCard(l, row, c, i * (l.width + CARD_GAP), top, id)));
    count = Math.max(count, row.cards.length);
    y -= row.height + CARD_GAP;
  }
  const h = l.look.g.valueHeight;
  const last = own.at(-1);
  if (last && last.to >= l.rows.length && l.total) {
    primitives.push(
      cellText({ x: 0, y: y + CARD_GAP - h * ROW, text: l.total, bold: true, right: false }, l.look, id),
    );
    y -= h * ROW * 1.5;
  }
  return { primitives, width: count * (l.width + CARD_GAP) - CARD_GAP, bottom: y + CARD_GAP };
}
