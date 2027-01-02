// Výkaz rozložený na víc listů: list si pamatuje jen volné místo a kolikátou část nese. Co na ni patří, se počítá
// z dnešního výkazu – po změně měřítka obrázků, podoby, sloupců nebo počtu řádků se části přeskládají samy.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { scheduleTable } from '../schedule/table.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import type { Rect } from './formats.ts';
import { scheduleLook } from '../table-style/resolve.ts';
import type { SheetLook } from './look.ts';
import { CARD_GAP, layoutCards, type CardsLayout } from './schedule-cards-drawing.ts';
import { ROW, STRIP_GAP, type Strip } from './schedule-cells.ts';
import { drawNotes } from './schedule-notes.ts';
import { layoutTable, tableStripHeight, type TableLayout } from './schedule-table-layout.ts';
import type { ScheduleLayout, Sheet, SheetDrawing } from './types.ts';

/** Rozložení a jeho části po listech (rozsahy pásů tabulky nebo řad karet). */
interface Paged<L> {
  readonly layout: L;
  readonly pages: readonly Strip[];
  /** Vejde se každý pás do místa? Ne = obrázek nebo sloupce jsou větší než list (nic se neořízne, jen přesáhne). */
  readonly fits: boolean;
}

/** Sloupce tabulky vedle sebe, kolik se jich do místa vejde. */
export function pageTable(
  m: Model,
  def: ScheduleDef,
  t: ScheduleTable,
  look: SheetLook,
  area: Rect,
): Paged<TableLayout> {
  const height = Math.floor(area.h);
  const layout = layoutTable(m, def, t, look, height);
  const n = Math.floor((area.w + STRIP_GAP) / (layout.width + STRIP_GAP));
  const step = Math.max(1, n);
  const pages = layout.strips.flatMap((_, i) =>
    i % step ? [] : [{ from: i, to: Math.min(i + step, layout.strips.length) }],
  );
  return { layout, pages, fits: n >= 1 && layout.strips.every((s) => tableStripHeight(layout, s) <= height) };
}

/** Řady karet pod sebou; dole zbývá místo na součet. */
export function pageCards(
  m: Model,
  def: ScheduleDef,
  t: ScheduleTable,
  look: SheetLook,
  area: Rect,
): Paged<CardsLayout> {
  const perRow = Math.floor((area.w + CARD_GAP) / (layoutCards(m, def, t, look).width + CARD_GAP));
  const layout = layoutCards(m, def, t, look, Math.max(1, perRow));
  const max = area.h - look.g.valueHeight * ROW * 1.5;
  const pages: Strip[] = [];
  let [from, used] = [0, 0];
  layout.rows.forEach((r, i) => {
    if (i > from && used + CARD_GAP + r.height > max) {
      pages.push({ from, to: i });
      [from, used] = [i, r.height];
    } else used += (i > from ? CARD_GAP : 0) + r.height;
  });
  pages.push({ from, to: layout.rows.length });
  return { layout, pages, fits: perRow >= 1 && layout.rows.every((r) => r.height <= max) };
}

/** Kreslí se výkaz jako karty? Prázdný výkaz je vždy tabulka (záhlaví). */
export const asCards = (def: ScheduleDef, t: ScheduleTable): boolean =>
  def.form === 'cards' && t.rows.length > 0;

/** Místo bez výšky poznámek pod výkazem. */
export function withoutNotes(t: ScheduleTable, area: Rect, look: SheetLook, id: Id): Rect {
  if (!t.notes?.length) return area;
  return { ...area, h: area.h - drawNotes(t.notes, area.w / 2, 0, look, id).height };
}

/** Kolik listů s místem `area` dnešní výkaz potřebuje a jestli se do nich vejde; výkaz chybí = null. */
export function pagesIn(m: Model, id: Id, area: Rect): { count: number; fits: boolean } | null {
  const [def, t] = [m.schedules[id], scheduleTable(m, id)];
  if (!def || !t) return null;
  const look = scheduleLook(m, def);
  const room = withoutNotes(t, area, look, id);
  const paged = asCards(def, t) ? pageCards(m, def, t, look, room) : pageTable(m, def, t, look, room);
  return { count: paged.pages.length, fits: paged.fits };
}

export interface PlacedPart {
  readonly sheet: Sheet;
  readonly drawing: SheetDrawing;
  readonly page: number;
}

/** Listy stejného rozložení výkazu podle čísla části; výkaz vložený v jednom kuse = nic. */
export function placedParts(m: Model, layout: ScheduleLayout | undefined): PlacedPart[] {
  if (!layout?.area) return [];
  return Object.values(m.sheets)
    .flatMap((sheet) =>
      sheet.drawings.flatMap((drawing): PlacedPart[] => {
        const own = drawing.source.layout;
        return own?.area && own.set === layout.set ? [{ sheet, drawing, page: own.page ?? 0 }] : [];
      }),
    )
    .sort((a, b) => a.page - b.page);
}

/** Kolik listů výkazu chybí, aby na nich byly všechny řádky. */
export function missingPages(m: Model, id: Id, layout: ScheduleLayout | undefined): number {
  const last = placedParts(m, layout).at(-1);
  const need = layout?.area && pagesIn(m, id, layout.area);
  return last && need ? Math.max(0, need.count - last.page - 1) : 0;
}
