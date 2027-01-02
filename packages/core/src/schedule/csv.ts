// Tabulka výkazu jako CSV (středník, desetinná čárka – jak ho otevře český Excel). Zápis do souboru dělá
// aplikace přes Platform (základ 13).
import { formatCell } from './fields.ts';
import type { ScheduleTable } from './compute.ts';

/** Text, který by Excel spustil jako vzorec (=, +, -, @ na začátku); číslo a samotná pomlčka zůstanou (40-1). */
const FORMULA = /^[=+\-@\t\r](?!$)/;
const NUMBER = /^[+-]?[\d\s]+(,\d+)?$/;

const plain = (s: string) => (FORMULA.test(s) && !NUMBER.test(s) ? `'${s}` : s);
const quoted = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const cell = (s: string) => quoted(plain(s));

export function scheduleToCsv(t: ScheduleTable): string {
  const head = t.columns.map((c) => cell(c.unit ? `${c.label} (${c.unit})` : c.label));
  const lines = t.rows.map((r) => {
    // „Celkem“ patří do prvního sloupce; je-li v něm součet, do prvního volného, ať řádek není k nerozeznání od prvku.
    const free = r.label ? t.columns.findIndex((c) => r.cells[c.key] === undefined) : -1;
    const texts = t.columns.map((c, i) => (i === free ? (r.label ?? '') : formatCell(c, r.cells[c.key])));
    return texts.map(cell).join(';');
  });
  // Prázdný výkaz má podmínky už v poznámce, že jim nic nevyhovuje.
  const own = [...(t.conditions && t.rows.length ? [`Filtr: ${t.conditions}`] : []), ...(t.notes ?? [])];
  const notes = own.length ? ['', ...own.map(cell)] : [];
  return [head.join(';'), ...lines, ...notes].join('\r\n') + '\r\n';
}
