// Výkaz a legenda na výkrese (návrh výkresových listů 3.5, V3; základ 8): stejná tabulka jako okno výkazu
// (`scheduleTable`), jen nakreslená čarami a texty v mm papíru (měřítko 1). Pera a výšky písma z grafiky listu
// (`sheetLook`). Levý horní roh výkazu je v bodě 0,0, řádky jdou dolů. Tabulka schedule-table-drawing.ts, karty
// schedule-cards-drawing.ts.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { scheduleTable } from '../schedule/table.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { drawCeilingLegend } from './ceiling-legend-drawing.ts';
import { drawSiteLegend } from './legend-drawing.ts';
import { scheduleLook } from '../table-style/resolve.ts';
import type { SheetLook } from './look.ts';
import { drawCards, layoutCards } from './schedule-cards-drawing.ts';
import { cellText, ROW } from './schedule-cells.ts';
import { drawNotes } from './schedule-notes.ts';
import {
  asCards,
  missingPages,
  pageCards,
  pagesIn,
  pageTable,
  placedParts,
  withoutNotes,
} from './schedule-paging.ts';
import { drawTable } from './schedule-table-drawing.ts';
import { layoutTable } from './schedule-table-layout.ts';
import type { ScheduleLayout } from './types.ts';

/** Na list už žádný řádek nezbyl (výkaz se zkrátil) a na poslední list se všechno nevešlo (výkaz narostl). */
const NOTHING_LEFT = 'Výkaz se vejde na předchozí listy.';
const MORE_LEFT = 'Výkaz pokračuje – doplň další listy.';
/** Obrázek nebo sloupce jsou větší než místo na listu – nic se neořízne, kresba přesáhne. */
const TOO_BIG = 'Výkaz se na list nevejde – umísti ho na větší formát, nebo zmenši obrázky.';

/** Co na listu chybí vysvětlit: výkaz je moc velký, nebo pokračuje a další list není. */
function warning(m: Model, id: Id, layout: ScheduleLayout | undefined): string | null {
  if (!layout?.area) return null;
  if (!pagesIn(m, id, layout.area)?.fits) return TOO_BIG;
  const last = placedParts(m, layout).at(-1)?.page === (layout.page ?? 0);
  return last && missingPages(m, id, layout) > 0 ? MORE_LEFT : null;
}

type Body = ReturnType<typeof drawTable>;

/** Čáry a texty výkazu bez poznámek. */
function body(m: Model, def: ScheduleDef, t: ScheduleTable, look: SheetLook, layout?: ScheduleLayout): Body {
  const cards = asCards(def, t);
  if (!layout?.area)
    return cards
      ? drawCards(layoutCards(m, def, t, look, layout?.perRow), def.id)
      : drawTable(layoutTable(m, def, t, look, layout?.columnHeight), def.id);
  const [room, page] = [withoutNotes(t, layout.area, look, def.id), layout.page ?? 0];
  const none = { from: 0, to: 0 };
  if (cards) {
    const p = pageCards(m, def, t, look, room);
    return drawCards(p.layout, def.id, p.pages[page] ?? none);
  }
  const p = pageTable(m, def, t, look, room);
  return drawTable(p.layout, def.id, p.pages[page] ?? none);
}

/** Čára, kterou styl tabulky vypnul, má pero 0. */
const drawn = (p: Primitive) => p.kind !== 'line' || p.stroke.pen !== 0;

const withoutHidden = (d: Drawing | null): Drawing | null =>
  d && !d.primitives.every(drawn) ? { ...d, primitives: d.primitives.filter(drawn) } : d;

/** Kresba výkazu; `layout` = jak se láme a která část na list patří. Výkaz chybí = null. */
export const drawScheduleTable = (m: Model, scheduleId: Id, layout?: ScheduleLayout): Drawing | null =>
  withoutHidden(drawnTable(m, scheduleId, layout));

function drawnTable(m: Model, scheduleId: Id, layout?: ScheduleLayout): Drawing | null {
  const def = m.schedules[scheduleId];
  if (def?.source === 'site-legend') return drawSiteLegend(m, def);
  if (def?.source === 'ceiling-legend') return drawCeilingLegend(m, def);
  const t = scheduleTable(m, scheduleId);
  if (!def || !t) return null;
  const look = scheduleLook(m, def);
  const line = (text: string, y: number) =>
    cellText({ x: 0, y, text, bold: true, right: false }, look, scheduleId);
  const d = body(m, def, t, look, layout);
  if (!d.primitives.length) return { scale: 1, primitives: [line(NOTHING_LEFT, 0)] };
  const text = warning(m, def.id, layout);
  const own = text ? [...d.primitives, line(text, d.bottom - look.g.valueHeight * ROW)] : d.primitives;
  const notes = t.notes?.length ? drawNotes(t.notes, d.width, d.bottom, look, scheduleId) : null;
  return { scale: 1, primitives: notes ? [notes.mask, ...own, ...notes.texts] : own };
}
