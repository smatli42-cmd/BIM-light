// Ochrany a omezení v místě jako výkaz (navrh-situace 6.8): každý druh na řádku se zdrojem, dnem a spolehlivostí. Místo,
// upozornění a zdroje s licencí jsou poznámky pod tabulkou, které nejdou smazat.
import type { Model } from '../model/types.ts';
import { LIMIT_DEFS, LIMIT_STATE_NAMES, reliabilityOf, sourceName } from '../site-plan/limits/kinds.ts';
import { dayText, limitLines, limitNotes } from '../site-plan/limits/list.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import type { ScheduleRow } from './types.ts';

const rows = (m: Model): ScheduleRow[] =>
  limitLines(m).map(({ kind, state, text: value, row }, order) => ({
    order,
    limit: LIMIT_DEFS[kind].label,
    state: LIMIT_STATE_NAMES[state],
    value,
    source: row ? sourceName(row) : LIMIT_DEFS[kind].source.name,
    reliability: row ? reliabilityOf(row) : '',
    checked: row ? dayText(row.checked) : '',
  }));

export const SITE_LIMITS_SOURCE: ScheduleSourceDef = {
  label: 'Ochrany a omezení',
  fields: [
    text('limit', 'Ochrana nebo omezení'),
    text('state', 'V místě'),
    { ...text('value', 'Údaj'), wrapMm: 85 },
    text('source', 'Zdroj'),
    text('reliability', 'Spolehlivost'),
    text('checked', 'Zjištěno'),
    num('order', 'Pořadí', '', 0, false),
  ],
  defaultFields: ['limit', 'state', 'value', 'source', 'reliability', 'checked'],
  defaultSortBy: 'order',
  notes: limitNotes,
  rows,
};
