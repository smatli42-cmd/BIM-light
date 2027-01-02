// Změna stylu a rozdíl dvou stylů. Výkaz ukládá jen rozdíl, takže změna stylu se projeví i v tabulce, která se
// v něčem liší (kromě toho, v čem se liší).
import {
  AUTO_COLUMN,
  TABLE_LINES,
  TABLE_PARTS,
  TABLE_ROWS,
  type TableColumnLook,
  type TablePatch,
  type TableStyleBody,
} from './types.ts';

type Obj = Readonly<Record<string, unknown>>;
const SINGLE = ['pad', 'leading', 'zebra', 'title', 'unitHeadLeft', 'bottomLine'] as const;

function mergeEach<K extends string, V extends object>(
  keys: readonly K[],
  base: Readonly<Record<K, V>>,
  change: Readonly<Partial<Record<K, Partial<V>>>> | undefined,
): Readonly<Record<K, V>> {
  if (!change) return base;
  return Object.fromEntries(keys.map((k) => [k, { ...base[k], ...change[k] }])) as Record<K, V>;
}

function mergeColumns(base: TableStyleBody['columns'], change: TablePatch['columns']) {
  if (!change) return base;
  const out: Record<string, TableColumnLook> = { ...base };
  for (const [k, c] of Object.entries(change)) out[k] = { ...AUTO_COLUMN, ...out[k], ...c };
  return out;
}

/** Styl po změně; co změna neříká, zůstane. */
export function applyPatch<T extends TableStyleBody>(style: T, p: TablePatch | undefined): T {
  if (!p) return style;
  const { parts, lines, heights, columns, ...single } = p;
  return {
    ...style,
    ...single,
    parts: mergeEach(TABLE_PARTS, style.parts, parts),
    lines: mergeEach(TABLE_LINES, style.lines, lines),
    heights: { ...style.heights, ...heights },
    columns: mergeColumns(style.columns, columns),
  };
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Hodnoty, ve kterých se `next` liší; nic = undefined. */
function diffOf(base: Obj, next: Obj): Obj | undefined {
  const own = Object.entries(next).filter(([k, v]) => v !== undefined && !same(base[k], v));
  return own.length ? Object.fromEntries(own) : undefined;
}

function diffEach(keys: readonly string[], base: Obj, next: Obj, empty: Obj = {}): Obj | undefined {
  const own = keys.flatMap((k) => {
    const d = diffOf((base[k] ?? empty) as Obj, (next[k] ?? empty) as Obj);
    return d ? [[k, d] as const] : [];
  });
  return own.length ? Object.fromEntries(own) : undefined;
}

/** Odchylka: co se musí ke stylu `base` přidat, aby vyšel `next`; stejné styly = undefined. */
export function diffPatch(base: TableStyleBody, next: TableStyleBody): TablePatch | undefined {
  const names = [...new Set([...Object.keys(base.columns), ...Object.keys(next.columns)])];
  const pick = (s: TableStyleBody): Obj => Object.fromEntries(SINGLE.map((k) => [k, s[k]]));
  const each = {
    parts: diffEach(TABLE_PARTS, base.parts, next.parts),
    lines: diffEach(TABLE_LINES, base.lines, next.lines),
    heights: diffOf(base.heights, Object.fromEntries(TABLE_ROWS.map((k) => [k, next.heights[k]]))),
    columns: diffEach(names, base.columns, next.columns, AUTO_COLUMN as unknown as Obj),
  };
  const out = {
    ...diffOf(pick(base), pick(next)),
    ...Object.fromEntries(Object.entries(each).filter(([, v]) => v)),
  };
  return Object.keys(out).length ? (out as TablePatch) : undefined;
}
