// Výkaz a legenda na výkrese (návrh výkresových listů 3.5, V3; základ 8): stejná tabulka jako okno výkazu
// (`scheduleTable`), jen nakreslená čarami a texty v mm papíru (měřítko 1). Pera a výšky písma z grafiky listu
// (`sheetLook`), šířka sloupce podle nejdelšího textu. Levý horní roh tabulky je v bodě 0,0, řádky jdou dolů.
import type { Drawing, Primitive, Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { formatCell } from '../schedule/fields.ts';
import { scheduleTable } from '../schedule/table.ts';
import { drawSiteLegend } from './legend-drawing.ts';
import { sheetLook, type SheetLook } from './look.ts';

/** Rezerva na širší písmo v prohlížeči (jako text-place.ts). */
const WIDE_FONT = 1.25;
/** Řádek = výška písma × ROW, odsazení textu od čáry sloupce = výška písma × PAD. */
const ROW = 2;
const PAD = 0.6;

const head = (c: ScheduleTable['columns'][number]) => (c.unit ? `${c.label} [${c.unit}]` : c.label);

/** Texty buněk po řádcích (záhlaví skupiny = jedna buňka přes celou šířku). */
function cellTexts(t: ScheduleTable): string[][] {
  return t.rows.map((r) =>
    r.kind === 'group'
      ? [r.label ?? '']
      : t.columns.map((c, i) => {
          const v = r.cells[c.key];
          return i === 0 && v === undefined ? (r.label ?? '') : formatCell(c, v);
        }),
  );
}

function columnWidths(t: ScheduleTable, rows: string[][], look: SheetLook): number[] {
  const h = look.g.valueHeight;
  return t.columns.map((c, i) => {
    const items = rows.filter((_, k) => t.rows[k]?.kind !== 'group');
    const texts = [head(c), ...items.map((r) => r[i] ?? '')];
    const w = Math.max(...texts.map((s) => textWidth(s, h) * WIDE_FONT));
    return Math.ceil(w + 2 * PAD * h);
  });
}

const line = (a: [number, number], b: [number, number], stroke: Stroke, id: Id): Primitive => ({
  kind: 'line',
  points: [
    { x: a[0], y: a[1] },
    { x: b[0], y: b[1] },
  ],
  closed: false,
  stroke,
  source: { role: 'scheduleGrid', elementId: id },
});

interface Cell {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly bold: boolean;
  readonly right: boolean;
}

function cellText(c: Cell, look: SheetLook, id: Id): Primitive {
  const h = look.g.valueHeight;
  return {
    kind: 'text',
    at: { x: c.x, y: c.y },
    text: c.text,
    heightMm: h,
    angle: 0,
    align: c.right ? 'right' : 'left',
    bold: c.bold,
    color: look.color,
    source: { role: 'scheduleText', elementId: id },
  };
}

/** Kresba tabulky výkazu; výkaz chybí = null. */
export function drawScheduleTable(m: Model, scheduleId: Id): Drawing | null {
  const def = m.schedules[scheduleId];
  if (def?.source === 'site-legend') return drawSiteLegend(m, def);
  const t = scheduleTable(m, scheduleId);
  if (!t) return null;
  const look = sheetLook(m.display);
  const h = look.g.valueHeight;
  const rowH = h * ROW;
  const rows = cellTexts(t);
  const widths = columnWidths(t, rows, look);
  const xs = widths.reduce<number[]>((a, w) => [...a, (a.at(-1) ?? 0) + w], [0]);
  const total = xs.at(-1) ?? 0;
  const bottom = -rowH * (rows.length + 1);
  const prims: Primitive[] = [];
  const text = (row: string[], y: number, bold: boolean, numeric: (i: number) => boolean) =>
    row.forEach((s, i) => {
      if (!s) return;
      const right = numeric(i);
      const x = right ? (xs[i + 1] ?? total) - PAD * h : (xs[i] ?? 0) + PAD * h;
      prims.push(cellText({ x, y, text: s, bold, right }, look, scheduleId));
    });
  text(t.columns.map(head), -rowH / 2, true, () => false);
  rows.forEach((r, k) => {
    const kind = t.rows[k]?.kind;
    const numeric = (i: number) => kind !== 'group' && !!t.columns[i]?.unit;
    text(r, -rowH * (k + 1.5), kind !== 'item', numeric);
  });
  for (let k = 0; k <= rows.length + 1; k++)
    prims.push(line([0, -rowH * k], [total, -rowH * k], k <= 1 ? look.block : look.grid, scheduleId));
  prims.push(line([0, 0], [0, bottom], look.block, scheduleId));
  prims.push(line([total, 0], [total, bottom], look.block, scheduleId));
  // Vnitřní svislé čáry po řádcích: záhlaví skupiny je jedna buňka přes celou šířku.
  [null, ...t.rows].forEach((r, k) => {
    if (r?.kind === 'group') return;
    for (const x of xs.slice(1, -1))
      prims.push(line([x, -rowH * k], [x, -rowH * (k + 1)], look.grid, scheduleId));
  });
  return { scale: 1, primitives: prims };
}
