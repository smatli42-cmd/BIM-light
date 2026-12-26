// Výkaz a legenda na výkrese (návrh výkresových listů 3.5, V3; základ 8): stejná tabulka jako okno výkazu
// (`scheduleTable`), jen nakreslená čarami a texty v mm papíru (měřítko 1). Pera a výšky písma z grafiky listu
// (`sheetLook`). Levý horní roh výkazu je v bodě 0,0, řádky jdou dolů. Tabulka schedule-table-drawing.ts, karty
// schedule-cards-drawing.ts.
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import { drawSiteLegend } from './legend-drawing.ts';
import { sheetLook } from './look.ts';
import { drawCards, layoutCards } from './schedule-cards-drawing.ts';
import { cellText } from './schedule-cells.ts';
import { drawNotes } from './schedule-notes.ts';
import { drawTable, layoutTable } from './schedule-table-drawing.ts';
import type { ScheduleLayout } from './types.ts';

/** Na list už žádný řádek nezbyl (výkaz se zkrátil). */
const NOTHING_LEFT = 'Výkaz se vejde na předchozí listy.';

/** Kresba výkazu; `layout` = jak se láme a která část na list patří. Výkaz chybí = null. */
export function drawScheduleTable(m: Model, scheduleId: Id, layout?: ScheduleLayout): Drawing | null {
  const def = m.schedules[scheduleId];
  if (def?.source === 'site-legend') return drawSiteLegend(m, def);
  const t = scheduleTable(m, scheduleId);
  if (!def || !t) return null;
  const look = sheetLook(m.display);
  const cards = def.form === 'cards' && t.rows.length > 0;
  const d = cards
    ? drawCards(layoutCards(m, def, t, look, layout?.perRow), scheduleId, layout)
    : drawTable(layoutTable(m, def, t, look, layout?.columnHeight), scheduleId, layout);
  if (!d.primitives.length) {
    const text = { x: 0, y: 0, text: NOTHING_LEFT, bold: false, right: false };
    return { scale: 1, primitives: [cellText(text, look, scheduleId)] };
  }
  const notes = t.notes?.length ? drawNotes(t.notes, d.width, d.bottom, look, scheduleId) : null;
  return { scale: 1, primitives: notes ? [notes.mask, ...d.primitives, ...notes.texts] : d.primitives };
}
