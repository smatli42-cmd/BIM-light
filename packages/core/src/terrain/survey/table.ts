// Seznam bodů TXT / CSV (navrh-teren 3.2): oddělovač a význam sloupců pozná z obsahu. Číslo bodu je text, takže
// nuly na začátku zůstanou a dlouhé číslo bodu se nesplete se souřadnicí.
import type { ColumnRole } from '../survey-types.ts';
import { fits, numberOf } from './coords.ts';

export interface SurveyTable {
  /** Řádky s body, buňky jako v souboru. */
  readonly rows: readonly (readonly string[])[];
  /** Řádky, které bodem nejsou (záhlaví, poznámky). */
  readonly unread: number;
  /** První řádky souboru, jak jsou. */
  readonly head: readonly string[];
  readonly lines: number;
}

const SPLITS: readonly ((l: string) => string[])[] = [
  (l) => l.split(/\s*;\s*/),
  (l) => l.split(/\s*\t\s*/),
  (l) => l.split(/[\s;]+/),
  (l) => l.split(/\s*,\s*/),
  (l) => l.split(/\s*,\s+/),
];
const quoted = (c: string) => c.replace(/^"(.*)"$/, '$1').trim();

/** Kolik má řádek čísel; souřadnice S-JTSK vedle sebe váží víc. */
function worth(cells: readonly string[]): number {
  const v = cells.map(numberOf);
  const pair = v.some((a, i) => i > 0 && a !== null && v[i - 1] !== null && fits(v[i - 1] as number, a));
  return (pair ? 100 : 0) + v.filter((x) => x !== null).length;
}

export function readTable(text: string): SurveyTable {
  const all = text.split(/\r\n?|\n/).map((l) => l.trim());
  const lines = all.filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));
  const sample = lines.slice(0, 200);
  let best: (l: string) => string[] = SPLITS[2] as (l: string) => string[];
  let top = -1;
  for (const split of SPLITS) {
    const score = sample.reduce((s, l) => s + worth(split(l).map(quoted)), 0);
    if (score > top) [best, top] = [split, score];
  }
  const cells = lines.map((l) => best(l).map(quoted));
  const near = (c: readonly string[]) => c.some((x, i) => i > 0 && numberOf(x) !== null && numberOf(c[i - 1] as string) !== null); // prettier-ignore
  const rows = cells.filter((c) => c.length >= 3 && near(c));
  return { rows, unread: lines.length - rows.length, head: all.slice(0, 5), lines: lines.length };
}

const share = (rows: SurveyTable['rows'], test: (r: readonly string[]) => boolean) =>
  rows.filter(test).length / Math.max(1, rows.length);

/** Desetinné číslo ve sloupci: souřadnice i výška ho mají, číslo bodu ne. */
const decimal = (t: string | undefined) => t !== undefined && /^[+-]?\d+[.,]\d+$/.test(t);

/** Sloupce Y a X (bez ohledu na pořadí): sousední čísla, která leží v ČR, jinak první dva desetinné. */
function pairAt(rows: SurveyTable['rows'], count: number): number | null {
  let best: number | null = null;
  let top = 0.5;
  for (let i = 0; i + 1 < count; i++) {
    const ok = share(rows, (r) => {
      const [a, b] = [numberOf(r[i] ?? ''), numberOf(r[i + 1] ?? '')];
      return a !== null && b !== null && !!fits(a, b);
    });
    const score = ok + share(rows, (r) => decimal(r[i]) && decimal(r[i + 1])) * 0.2;
    if (ok >= 0.5 && score > top) [best, top] = [i, score];
  }
  if (best !== null) return best;
  for (let i = 0; i + 1 < count; i++)
    if (share(rows, (r) => decimal(r[i]) && decimal(r[i + 1])) > 0.6) return i;
  return null;
}

/** Význam sloupců; null = souřadnice v souboru nejsou poznat. */
export function columnsOf(t: SurveyTable): ColumnRole[] | null {
  const rows = t.rows.slice(0, 500);
  const count = Math.max(0, ...rows.map((r) => r.length));
  const at = pairAt(rows, count);
  if (at === null) return null;
  const roles = Array.from({ length: count }, (): ColumnRole => 'skip');
  const [a, b] = [numberOf(rows[0]?.[at] ?? ''), numberOf(rows[0]?.[at + 1] ?? '')];
  const swapped = a !== null && b !== null && fits(a, b)?.order === 'xy';
  [roles[at], roles[at + 1]] = swapped ? ['x', 'y'] : ['y', 'x'];
  if (at > 0) roles[at - 1] = 'no';
  const numeric = (i: number) => share(rows, (r) => !r[i] || numberOf(r[i]) !== null) > 0.8;
  const z = at + 2 < count && numeric(at + 2) ? at + 2 : -1;
  if (z >= 0) roles[z] = 'z';
  const code = (z < 0 ? at + 1 : z) + 1;
  if (code < count) roles[code] = 'code';
  return roles;
}
