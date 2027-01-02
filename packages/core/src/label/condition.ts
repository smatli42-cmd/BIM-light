// Podmínka „pole – porovnání – hodnota“ (docs/navrh-editor-popisek.md 3.3): jedna funkce pro řádek popisky,
// hromadné popsání i filtr výkazu.
import { formatCell, roundDecimals, type ScheduleField } from '../schedule/fields.ts';
import type { CellValue, ScheduleRow } from '../schedule/types.ts';
import type { FieldCondition, FieldOp } from './types.ts';

export const FIELD_OP_NAMES: Readonly<Record<FieldOp, string>> = {
  is: 'je',
  isNot: 'není',
  greater: 'je větší než',
  less: 'je menší než',
  contains: 'obsahuje',
  empty: 'je prázdné',
  notEmpty: 'není prázdné',
};

export const opNeedsValue = (op: FieldOp): boolean => op !== 'empty' && op !== 'notEmpty';

export const isEmptyValue = (v: CellValue | undefined): boolean =>
  v === undefined || (typeof v === 'string' && !v.trim());

/** Číslo z hodnoty nebo textu („1 200,5“); nejde-li přečíst, NaN. */
export const toNumber = (v: CellValue | string | number | undefined): number =>
  typeof v === 'number'
    ? v
    : typeof v === 'string' && v.trim()
      ? Number(v.replace(/\s/g, '').replace(',', '.'))
      : NaN;

/** Text k porovnání: ano / ne a desetinná čárka jako v tabulce. */
const asText = (v: CellValue | string | number | undefined) =>
  (typeof v === 'boolean'
    ? formatCell(undefined, v)
    : typeof v === 'number'
      ? String(v).replace('.', ',')
      : (v ?? '')
  )
    .trim()
    .toLocaleLowerCase('cs');

/** Ano / ne jde zadat i jako true / false. */
const BOOLEANS: Readonly<Record<string, string>> = { true: 'ano', false: 'ne' };

/** Hledaný text; číslo zadané proti textu (číslo místnosti 1.01) platí s čárkou i s tečkou. */
const wanted = (want: string | number | undefined): string[] =>
  typeof want === 'number' ? [asText(want), String(want)] : [asText(want)];

function sameValue(v: CellValue | undefined, want: string | number | undefined): boolean {
  if (typeof v === 'number') return Math.abs(v - toNumber(want)) < 1e-6;
  return wanted(want).some((t) => asText(v) === (typeof v === 'boolean' ? (BOOLEANS[t] ?? t) : t));
}

/** Číslo se porovnává zaokrouhlené na místa pole `field` – tak, jak ho uživatel vidí. */
export function meetsCondition(row: ScheduleRow, c: FieldCondition, field?: ScheduleField): boolean {
  const raw = row[c.field];
  const v = field && typeof raw === 'number' ? roundDecimals(raw, field.decimals) : raw;
  if (c.op === 'empty') return isEmptyValue(v);
  if (c.op === 'notEmpty') return !isEmptyValue(v);
  if (c.op === 'is') return sameValue(v, c.value);
  if (c.op === 'isNot') return !sameValue(v, c.value);
  if (c.op === 'contains') return wanted(c.value).some((t) => asText(v).includes(t));
  return c.op === 'greater' ? toNumber(v) > toNumber(c.value) : toNumber(v) < toNumber(c.value);
}

/** „Tloušťka je větší než 200 mm“. */
export function fieldConditionText(c: FieldCondition, field: ScheduleField | undefined): string {
  const unit = field?.unit ? ` ${field.unit}` : '';
  const value = opNeedsValue(c.op)
    ? ` ${String(c.value ?? '').replace('.', typeof c.value === 'number' ? ',' : '.')}${unit}`
    : '';
  return `${field?.label ?? c.field} ${FIELD_OP_NAMES[c.op]}${value}`;
}

/** Různé hodnoty pole tak, jak je ukazuje tabulka, seřazené; prázdné ne. */
export function distinctValues(
  rows: readonly (ScheduleRow | null | undefined)[],
  field: ScheduleField,
): string[] {
  const all = new Set(rows.map((r) => formatCell(field, r?.[field.key]).trim()));
  all.delete('');
  return [...all].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }));
}
