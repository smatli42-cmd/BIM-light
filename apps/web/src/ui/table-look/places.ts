// Co leží na papíře náhledu pod myší: hrana sloupce, hrana řádku, nebo část tabulky. Souřadnice v mm, osa y nahoru.
import {
  LOOK_LIMITS,
  type SchedulePreview,
  type TablePart,
  type TablePlaces,
  type TableRowKind,
} from '@bim-light/core';

interface Point {
  readonly x: number;
  readonly y: number;
  /** mm papíru na jeden px: úchop je aspoň pár px široký. */
  readonly mm: number;
}

export interface Edge {
  readonly kind: 'col' | 'row';
  /** Klíč sloupce, nebo druh řádku. */
  readonly key: string;
  readonly name: string;
  readonly size: number;
  readonly min: number;
  readonly max: number;
  /** Šířka, při které se slova sloupce ještě nedělí: tah se na ni přichytí. */
  readonly word?: number;
}

/** Jak daleko od hrany jde chytit (mm), nejméně 5 px. */
const COL_REACH = 1.1;
const ROW_REACH = 0.8;
const MIN_REACH_PX = 5;
/** Trojúhelníky přečnívají nad tabulku. */
const MARK = 2;

const ROW_NAMES: Readonly<Record<TableRowKind, string>> = {
  head: 'záhlaví',
  row: 'řádků',
  group: 'skupin',
  total: 'součtu',
};

const nearest = <T>(items: readonly T[], far: (t: T) => number, reach: number): T | undefined => {
  const best = items.map((t) => ({ t, d: far(t) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d <= reach ? best.t : undefined;
};

/** Hrana, kterou jde táhnout; sloupce mají přednost před řádky. */
export function edgeAt(v: SchedulePreview, p: Point): Edge | null {
  const t = v.places;
  if (!t || p.y > MARK || p.y < -t.height - ROW_REACH) return null;
  const col = nearest(t.columns, (c) => Math.abs(c.x1 - p.x), Math.max(COL_REACH, MIN_REACH_PX * p.mm));
  const width = { min: LOOK_LIMITS.column.minimum, max: LOOK_LIMITS.column.maximum };
  if (col) {
    const word = col.word !== undefined && { word: col.word };
    return { kind: 'col', key: col.key, name: col.label, size: col.x1 - col.x0, ...width, ...word };
  }
  if (p.x < 0 || p.x > t.width) return null;
  const row = nearest(t.rows, (r) => Math.abs(r.bottom - p.y), Math.max(ROW_REACH, MIN_REACH_PX * p.mm));
  if (!row) return null;
  const height = { min: LOOK_LIMITS.height.minimum, max: LOOK_LIMITS.height.maximum };
  return { kind: 'row', key: row.kind, name: ROW_NAMES[row.kind], size: row.top - row.bottom, ...height };
}

const SNAP_PX = 8;

/** Velikost při tahu o `by` mm: po půl milimetru, u sloupce s přichycením na nejdelší slovo (Alt = bez něj). */
export function dragSize(e: Edge, by: number, mm: number, alt: boolean): number {
  const v = e.size + by;
  const snap = !alt && e.word !== undefined && Math.abs(v - e.word) <= SNAP_PX * mm;
  return Math.min(e.max, Math.max(e.min, snap ? (e.word ?? v) : Math.round(v * 2) / 2));
}

export const dragTip = (e: Edge, v: number): string => {
  const mm = `${v.toLocaleString('cs-CZ', { minimumFractionDigits: 1 })} mm`;
  return e.kind === 'col'
    ? `Sloupec ${e.name}: ${mm}${v === e.word ? ' – podle nejdelšího slova' : ''}`
    : `Výška ${e.name}: ${mm}`;
};

const partOfCell = (kind: TableRowKind, column: number): TablePart =>
  kind === 'row' && column === 0 ? 'side' : kind;

/** Část a sloupec pod bodem; karty a legendy bez tabulky jsou celé „řádky“. */
export function partAt(v: SchedulePreview, p: Point): { part: TablePart; col?: string } | null {
  const inside = (r: { x: number; y: number; w: number; h: number }) =>
    p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  if (v.title && inside(v.title)) return { part: 'title' };
  const t = v.places;
  if (!t) return inside(v.box) ? { part: 'row' } : null;
  const row = t.rows.find((r) => p.y <= r.top && p.y >= r.bottom);
  const i = t.columns.findIndex((c) => p.x >= c.x0 && p.x <= c.x1);
  const column = t.columns[i];
  if (!row || !column) return null;
  return { part: partOfCell(row.kind, i), col: column.key };
}

const rect = (x0: number, x1: number, top: number, bottom: number) =>
  `M${x0} ${-top}H${x1}V${-bottom}H${x0}Z`;

function cellsPath(t: TablePlaces, part: TablePart): string {
  return t.rows
    .flatMap((r) => {
      if (r.kind === 'group') return part === 'group' ? [rect(0, t.width, r.top, r.bottom)] : [];
      return t.columns
        .filter((_, i) => partOfCell(r.kind, i) === part)
        .map((c) => rect(c.x0, c.x1, r.top, r.bottom));
    })
    .join('');
}

/** Čára pod myší: hrana sloupce přes celou tabulku, u řádků hrany všech, které se změní s ní. */
export function edgePath(t: TablePlaces, e: Edge): string {
  if (e.kind === 'col') {
    const c = t.columns.find((x) => x.key === e.key);
    return c ? `M${c.x1} 0V${t.height}` : '';
  }
  return t.rows
    .filter((r) => r.kind === e.key)
    .map((r) => `M0 ${-r.bottom}H${t.width}`)
    .join('');
}

/** Obrys vybrané části (cesta SVG, osa y dolů). */
export function selectedPath(v: SchedulePreview, part: TablePart): string {
  if (part === 'title') {
    const r = v.title;
    return r ? rect(r.x, r.x + r.w, r.y + r.h, r.y) : '';
  }
  return v.places ? cellsPath(v.places, part) : '';
}
