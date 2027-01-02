// Podmínky filtru výkazu v příkazech: pole podle klíče nebo názvu, hodnota povinná a u větší / menší číslo.
import { FIELD_OP_NAMES, opNeedsValue, toNumber } from '../../label/condition.ts';
import type { FieldCondition } from '../../label/types.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import { conditionFields, hasConditions } from '../../schedule/conditions.ts';
import { findField, unknownFieldText } from '../../schedule/find-field.ts';
import type { ScheduleFilter, ScheduleSource } from '../../schedule/types.ts';
import { fail } from '../types.ts';

function checked(source: ScheduleSource, c: FieldCondition): FieldCondition {
  const fields = conditionFields(SCHEDULE_SOURCE_DEFS[source]);
  const f = findField(fields, c.field) ?? fail('invalid-params', unknownFieldText(fields, c.field));
  const { op } = c;
  if (!opNeedsValue(op)) return { field: f.key, op };
  const value = typeof c.value === 'string' ? c.value.trim() : c.value;
  if (value === undefined || value === '')
    return fail('invalid-params', `Podmínka „${f.label} ${FIELD_OP_NAMES[op]}“ nemá hodnotu`);
  const n = toNumber(value);
  if ((op === 'greater' || op === 'less') && Number.isNaN(n))
    return fail(
      'invalid-params',
      `Podmínka „${f.label} ${FIELD_OP_NAMES[op]}“ potřebuje číslo, ne „${value}“`,
    );
  // Číslo se uloží jako číslo, ať na zápisu s čárkou nebo mezerou nezáleží.
  return { field: f.key, op, value: f.unit && op !== 'contains' && !Number.isNaN(n) ? n : value };
}

/** Filtr s ověřenými podmínkami; prázdný seznam se neukládá. */
export function withConditions(source: ScheduleSource, filter: ScheduleFilter): ScheduleFilter {
  const { conditions, ...rest } = filter;
  if (!conditions?.length) return rest;
  if (!hasConditions(source))
    fail('invalid', `${SCHEDULE_SOURCE_DEFS[source].label} podmínky nemá, řídí se pohledem`);
  return { ...rest, conditions: conditions.map((c) => checked(source, c)) };
}
