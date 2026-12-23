// Podmínka „pole – porovnání – hodnota“ (docs/navrh-editor-popisek.md 3.3): jedna funkce pro řádek popisky,
// později i pro hromadné popsání a filtr výkazu.
import { roundDecimals, type ScheduleField } from '../schedule/fields.ts';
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

const asNumber = (v: CellValue | string | number | undefined): number =>
  typeof v === 'number'
    ? v
    : typeof v === 'string' && v.trim()
      ? Number(v.replace(/\s/g, '').replace(',', '.'))
      : NaN;

const asText = (v: CellValue | string | number | undefined) =>
  String(v ?? '')
    .trim()
    .toLocaleLowerCase('cs');

function sameValue(v: CellValue | undefined, want: string | number | undefined): boolean {
  if (typeof v === 'number') return Math.abs(v - asNumber(want)) < 1e-6;
  return asText(v) === asText(want);
}

/** Číslo se porovnává zaokrouhlené na místa pole `field` – tak, jak ho uživatel vidí. */
export function meetsCondition(row: ScheduleRow, c: FieldCondition, field?: ScheduleField): boolean {
  const raw = row[c.field];
  const v = field && typeof raw === 'number' ? roundDecimals(raw, field.decimals) : raw;
  if (c.op === 'empty') return isEmptyValue(v);
  if (c.op === 'notEmpty') return !isEmptyValue(v);
  if (c.op === 'is') return sameValue(v, c.value);
  if (c.op === 'isNot') return !sameValue(v, c.value);
  if (c.op === 'contains') return asText(v).includes(asText(c.value));
  return c.op === 'greater' ? asNumber(v) > asNumber(c.value) : asNumber(v) < asNumber(c.value);
}
