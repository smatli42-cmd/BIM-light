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
import { drawSiteLegend, wrap } from './legend-drawing.ts';
import { sheetLook, type SheetLook } from './look.ts';
import { drawNotes } from './schedule-notes.ts';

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

/** Buňka po řádcích textu: dlouhý text sloupce s `wrapMm` se zalomí. */
const cellLines = (t: ScheduleTable, rows: string[][], h: number): string[][][] =>
  rows.map((r, k) =>
    r.map((s, i) => {
      const wide = t.rows[k]?.kind === 'group' ? undefined : t.columns[i]?.wrapMm;
      return wide && s ? wrap(s, h * (WIDE_FONT / 1.15), wide) : [s];
    }),
  );

function columnWidths(t: ScheduleTable, rows: string[][][], look: SheetLook): number[] {
  const h = look.g.valueHeight;
  return t.columns.map((c, i) => {
    const items = rows.filter((_, k) => t.rows[k]?.kind !== 'group');
    const texts = [head(c), ...items.flatMap((r) => r[i] ?? '')];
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

/** Čáry tabulky: `ys` = vodorovné čáry shora dolů, `xs` = svislé zleva doprava. */
function gridLines(t: ScheduleTable, xs: number[], ys: number[], look: SheetLook, id: Id): Primitive[] {
  const [total, bottom] = [xs.at(-1) ?? 0, ys.at(-1) ?? 0];
  const out = ys.map((y, k) => line([0, y], [total, y], k <= 1 ? look.block : look.grid, id));
  out.push(line([0, 0], [0, bottom], look.block, id));
  out.push(line([total, 0], [total, bottom], look.block, id));
  // Vnitřní svislé čáry po řádcích: záhlaví skupiny je jedna buňka přes celou šířku.
  [null, ...t.rows].forEach((r, k) => {
    if (r?.kind === 'group') return;
    for (const x of xs.slice(1, -1)) out.push(line([x, ys[k] ?? 0], [x, ys[k + 1] ?? 0], look.grid, id));
  });
  return out;
}

/** Řádkování zalomeného textu = výška písma × LINE. */
const LINE = 1.5;

/** Kresba tabulky výkazu; výkaz chybí = null. */
export function drawScheduleTable(m: Model, scheduleId: Id): Drawing | null {
  const def = m.schedules[scheduleId];
  if (def?.source === 'site-legend') return drawSiteLegend(m, def);
  const t = scheduleTable(m, scheduleId);
  if (!t) return null;
  const look = sheetLook(m.display);
  const h = look.g.valueHeight;
  const rowH = h * ROW;
  const rows = [t.columns.map((c) => [head(c)]), ...cellLines(t, cellTexts(t), h)];
  const xs = columnWidths(t, rows.slice(1), look).reduce<number[]>(
    (a, w) => [...a, (a.at(-1) ?? 0) + w],
    [0],
  );
  const total = xs.at(-1) ?? 0;
  const lines = rows.map((r) => Math.max(1, ...r.map((c) => c.length)));
  // Bez zalomení přesně násobky výšky řádku.
  const more = (k: number) => lines.slice(0, k).reduce((s, n) => s + (n - 1), 0) * h * LINE;
  const ys = [...rows, null].map((_, k) => -rowH * k - more(k));
  const texts = rows.flatMap((row, k) => {
    const kind = k ? t.rows[k - 1]?.kind : 'head';
    return row.flatMap((cell, i) => {
      const right = !!k && kind !== 'group' && !!t.columns[i]?.unit;
      const x = right ? (xs[i + 1] ?? total) - PAD * h : (xs[i] ?? 0) + PAD * h;
      return cell.flatMap((text, n) => {
        const y = (ys[k] ?? 0) - rowH / 2 - n * h * LINE;
        return text ? [cellText({ x, y, text, bold: kind !== 'item', right }, look, scheduleId)] : [];
      });
    });
  });
  const table = [...texts, ...gridLines(t, xs, ys, look, scheduleId)];
  const notes = t.notes?.length ? drawNotes(t.notes, total, ys.at(-1) ?? 0, look, scheduleId) : null;
  return { scale: 1, primitives: notes ? [notes.mask, ...table, ...notes.texts] : table };
}
