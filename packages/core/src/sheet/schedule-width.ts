// Celková šířka tabulky výkazu: sloupce se zvětší nebo zmenší ve stejném poměru na půl milimetru, zbytek dostane
// nejširší. Sloupec s obrázkem se nezmenší pod obrázek.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { tablePlaces } from './schedule-preview.ts';

/** Nejužší sloupec (mm). */
export const MIN_COLUMN = 4;
const STEP = 0.5;

/** Šířky sloupců podle klíče pro celkovou šířku `total`; výkaz bez tabulky = null. */
export function widthsForTotal(m: Model, id: Id, total: number): Record<string, number> | null {
  const places = tablePlaces(m, id);
  if (!places) return null;
  const k = total / places.width;
  const widths = places.columns.map((c) =>
    Math.max(MIN_COLUMN, Math.floor(((c.x1 - c.x0) * k) / STEP) * STEP),
  );
  const widest = widths.indexOf(Math.max(...widths));
  const rest = total - widths.reduce((s, w) => s + w, 0);
  const own = (w: number, i: number) => (i === widest ? Math.max(MIN_COLUMN, +(w + rest).toFixed(2)) : w);
  return Object.fromEntries(places.columns.map((c, i) => [c.key, own(widths[i] ?? MIN_COLUMN, i)]));
}
