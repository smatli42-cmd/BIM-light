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
  const all = places.columns.map((c) => ({ key: c.key, w: c.x1 - c.x0, least: c.least ?? MIN_COLUMN }));
  const sum = (ws: readonly number[]) => ws.reduce((s, w) => s + w, 0);
  // Sloupec, který by vyšel užší, než může být, zůstane na nejmenší šířce a zbytek se rozdělí ostatním.
  let free = all;
  let k = total / places.width;
  for (;;) {
    const next = free.filter((c) => c.w * k >= c.least);
    if (next.length === free.length || !next.length) break;
    const held = sum(all.filter((c) => !next.includes(c)).map((c) => c.least));
    free = next;
    k = Math.max(0, total - held) / sum(free.map((c) => c.w));
  }
  const widths = all.map((c) =>
    free.includes(c) ? Math.max(c.least, Math.floor((c.w * k) / STEP) * STEP) : c.least,
  );
  const widest = all.reduce(
    (a, c, i) => (free.includes(c) && (widths[i] ?? 0) > (widths[a] ?? 0) ? i : a),
    0,
  );
  const rest = total - sum(widths);
  const own = (w: number, i: number) => (i === widest ? Math.max(all[i]?.least ?? 0, w + rest) : w);
  return Object.fromEntries(all.map((c, i) => [c.key, +own(widths[i] ?? 0, i).toFixed(2)]));
}
