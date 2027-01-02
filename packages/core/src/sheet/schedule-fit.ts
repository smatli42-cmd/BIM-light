// Výkaz na prázdný list: vedle razítka nebo nad něj? Vybere se místo, které potřebuje nejmíň listů; obrázky se
// nezmenšují. Jak se výkaz do místa rozloží, počítá schedule-paging.ts.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { frameRect, sheetFrame, type Rect } from './formats.ts';
import { scheduleStyle } from '../table-style/resolve.ts';
import { sheetLook, type SheetLook } from './look.ts';
import { pagesIn } from './schedule-paging.ts';
import { sheetBlockRect } from './title-block.ts';
import { styledTitleLook } from './title.ts';
import type { Sheet, SheetFormat } from './types.ts';

/** Odstup výkazu od rámečku a razítka a místo na titulek nad ním (mm papíru, násobek výšky titulku). */
const EDGE = 5;
const TITLE_ROOM = 2;

export interface SchedulePages {
  /** Místo pro výkaz na listu (stejné na všech). */
  readonly area: Rect;
  /** Kolik listů výkaz zabere. */
  readonly count: number;
}

/** Volné obdélníky prázdného listu: vedle razítka a nad ním (pod ním a napravo u razítka jinde). */
function freeAreas(m: Model, sheet: Sheet, look: SheetLook): Rect[] {
  const f = frameRect(sheet.format, sheetFrame(sheet));
  const b = sheetBlockRect(m, sheet, f);
  const [right, top] = [f.x + f.w, f.y + f.h];
  const all: Rect[] = [
    { x: f.x, y: f.y, w: b.x - f.x, h: f.h },
    { x: f.x, y: b.y + b.h, w: f.w, h: top - b.y - b.h },
    { x: b.x + b.w, y: f.y, w: right - b.x - b.w, h: f.h },
    { x: f.x, y: f.y, w: f.w, h: b.y - f.y },
  ];
  const title = look.g.titleHeight * TITLE_ROOM;
  return all
    .map((r) => ({ x: r.x + EDGE, y: r.y + EDGE, w: r.w - 2 * EDGE, h: r.h - 2 * EDGE - title }))
    .filter((r) => r.w > 0 && r.h > 0);
}

/** Jak výkaz rozložit na prázdné listy podle vzoru `sheet`; nevejde se ani jeden řádek = null. */
export function schedulePages(m: Model, id: Id, sheet: Sheet): SchedulePages | null {
  const def = m.schedules[id];
  const look = sheetLook(m.display);
  const own = def?.look ? styledTitleLook(look, scheduleStyle(m, def)) : look;
  const options = freeAreas(m, sheet, own).flatMap((area) => {
    const p = pagesIn(m, id, area);
    return p?.fits ? [{ area, count: p.count }] : [];
  });
  const least = Math.min(...options.map((o) => o.count));
  return options.find((o) => o.count === least) ?? null;
}

/** Formáty, které se zkusí po řadě, a kolik listů smí výpis zabrat, než se vezme větší. */
export const FEW_SHEETS = 2;
export const SCHEDULE_FORMATS: readonly SheetFormat[] = ['A3', 'A2', 'A1', 'A0'].map((key) => ({
  key,
  landscape: true,
}));
