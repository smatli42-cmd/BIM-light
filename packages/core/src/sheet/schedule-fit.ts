// Rozložení výkazu na listy: kolik sloupců tabulky (karet v řadě) se vejde na list vedle razítka nebo nad něj, kde
// se výkaz zlomí a kolik listů potřebuje. Vybere se místo, které jich potřebuje nejmíň; obrázky se nezmenšují.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import { frameRect, sheetFrame, type Rect } from './formats.ts';
import { sheetLook } from './look.ts';
import { CARD_GAP, layoutCards } from './schedule-cards-drawing.ts';
import { ROW, STRIP_GAP } from './schedule-cells.ts';
import { drawNotes } from './schedule-notes.ts';
import { layoutTable, tableStripHeight } from './schedule-table-drawing.ts';
import { sheetBlockRect } from './title-block.ts';
import type { ScheduleLayout, Sheet, SheetFormat } from './types.ts';

/** Odstup výkazu od rámečku a razítka a místo na titulek nad ním (mm papíru, násobek výšky titulku). */
const EDGE = 5;
const TITLE_ROOM = 2;

export interface SchedulePages {
  /** Místo pro výkaz na listu (stejné na všech). */
  readonly area: Rect;
  /** Co patří na který list. */
  readonly layouts: readonly ScheduleLayout[];
}

/** Volné obdélníky prázdného listu: vedle razítka a nad ním (pod ním a napravo u razítka jinde). */
function freeAreas(m: Model, sheet: Sheet): Rect[] {
  const f = frameRect(sheet.format, sheetFrame(sheet));
  const b = sheetBlockRect(m, sheet, f);
  const [right, top] = [f.x + f.w, f.y + f.h];
  const all: Rect[] = [
    { x: f.x, y: f.y, w: b.x - f.x, h: f.h },
    { x: f.x, y: b.y + b.h, w: f.w, h: top - b.y - b.h },
    { x: b.x + b.w, y: f.y, w: right - b.x - b.w, h: f.h },
    { x: f.x, y: f.y, w: f.w, h: b.y - f.y },
  ];
  const title = sheetLook(m.display).g.titleHeight * TITLE_ROOM;
  return all
    .map((r) => ({ x: r.x + EDGE, y: r.y + EDGE, w: r.w - 2 * EDGE, h: r.h - 2 * EDGE - title }))
    .filter((r) => r.w > 0 && r.h > 0);
}

/** Rozdělí pásy na listy po `n`; poslední list bere vše až do konce. */
const pagesOf = (starts: readonly number[], base: ScheduleLayout): ScheduleLayout[] =>
  starts.map((from, i) => ({ ...base, from, to: starts[i + 1] ?? null }));

function tablePages(m: Model, id: Id, area: Rect, height: number): ScheduleLayout[] | null {
  const [def, t] = [m.schedules[id], scheduleTable(m, id)];
  if (!def || !t) return null;
  const columnHeight = Math.floor(height);
  const l = layoutTable(m, def, t, sheetLook(m.display), columnHeight);
  const n = Math.floor((area.w + STRIP_GAP) / (l.width + STRIP_GAP));
  if (n < 1 || l.strips.some((s) => tableStripHeight(l, s) > height)) return null;
  const starts = l.strips.flatMap((_, i) => (i % n === 0 ? [i] : []));
  return pagesOf(starts, { columnHeight });
}

function cardPages(m: Model, id: Id, area: Rect, height: number): ScheduleLayout[] | null {
  const [def, t] = [m.schedules[id], scheduleTable(m, id)];
  if (!def || !t) return null;
  const look = sheetLook(m.display);
  const perRow = Math.floor((area.w + CARD_GAP) / (layoutCards(m, def, t, look).width + CARD_GAP));
  if (perRow < 1) return null;
  const { rows } = layoutCards(m, def, t, look, perRow);
  const max = height - look.g.valueHeight * ROW * 1.5;
  if (rows.some((r) => r.height > max)) return null;
  const starts = [0];
  let used = 0;
  rows.forEach((r, i) => {
    if (used && used + CARD_GAP + r.height > max) {
      starts.push(i);
      used = r.height;
    } else used += (used ? CARD_GAP : 0) + r.height;
  });
  return pagesOf(starts, { perRow });
}

/** Jak výkaz rozložit na prázdné listy podle vzoru `sheet`; nevejde se ani jeden řádek = null. */
export function schedulePages(m: Model, id: Id, sheet: Sheet): SchedulePages | null {
  const [def, t] = [m.schedules[id], scheduleTable(m, id)];
  if (!def || !t) return null;
  const cards = def.form === 'cards' && t.rows.length > 0;
  const options = freeAreas(m, sheet).flatMap((area) => {
    const notes = t.notes?.length ? drawNotes(t.notes, area.w / 2, 0, sheetLook(m.display), id).height : 0;
    const layouts = (cards ? cardPages : tablePages)(m, id, area, area.h - notes);
    return layouts ? [{ area, layouts }] : [];
  });
  const least = Math.min(...options.map((o) => o.layouts.length));
  return options.find((o) => o.layouts.length === least) ?? null;
}

/** Formáty, které se zkusí po řadě, a kolik listů smí výpis zabrat, než se vezme větší. */
export const FEW_SHEETS = 2;
export const SCHEDULE_FORMATS: readonly SheetFormat[] = ['A3', 'A2', 'A1', 'A0'].map((key) => ({
  key,
  landscape: true,
}));
