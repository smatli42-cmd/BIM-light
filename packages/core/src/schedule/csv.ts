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
  const lines = t.rows.map((r) =>
    t.columns
      .map((c, i) =>
        i === 0 && r.label && r.cells[c.key] === undefined ? r.label : formatCell(c, r.cells[c.key]),
      )
      .map(cell)
      .join(';'),
  );
  const notes = t.notes?.length ? ['', ...t.notes.map(cell)] : [];
  return [head.join(';'), ...lines, ...notes].join('\r\n') + '\r\n';
}
