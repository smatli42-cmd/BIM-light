// Výpis zařizovacích předmětů podle makety (docs/navrh-zarizovaci-predmety, scéna Výpis): definice obyčejného výkazu.
// Podoba Karty ze stejného výkazu dělá legendu; výrobce a kód se zapnou ve sloupcích.
import type { ScheduleDef } from './types.ts';

const FIELDS = ['mark', 'description', 'dims', 'top', 'connections', 'room', 'count'] as const;

export const FIXTURE_LIST = {
  name: 'Výpis zařizovacích předmětů',
  source: 'sanitary',
  fields: FIELDS,
  groupBy: FIELDS.filter((f) => f !== 'count'),
  itemize: false,
  sortBy: 'mark',
  picture: { on: true },
} as const;

/** Pole, která přibyla s výpisem (docs/STAV-zarizovaci-predmety.md Z6). */
export const FIXTURE_LIST_FIELDS: readonly string[] = [
  'description',
  'dims',
  'top',
  'connections',
  'maker',
  'code',
];

/** Je to výpis s popisem a připojením, nebo dřívější prostý výkaz? */
export const isFixtureList = (d: Pick<ScheduleDef, 'source' | 'fields'>): boolean =>
  d.source === FIXTURE_LIST.source && d.fields.some((f) => FIXTURE_LIST_FIELDS.includes(f));
