// Společné parametry příkazů popisek.
import { S } from '../schema.ts';
import { WHEN } from './schema.ts';

export const GROUP = 'Popisky';
export const SECTION = {
  ...S.id,
  description: 'řez / pohled, do kterého popisky patří; chybí = půdorys podlaží',
};
export const TYPE = { ...S.id, description: 'typ popisky (labelType.list); chybí = výchozí typ projektu' };
export const LABELS = {
  type: 'array',
  items: S.id,
  minItems: 1,
  description: 'popisky (label.list)',
} as const;
export const ELEMENTS = {
  type: 'array',
  items: S.id,
  minItems: 1,
  description: 'prvky: jejich popisky na všech výkresech',
} as const;

/** Podmínky hromadného popsání: stejný zápis „pole – porovnání – hodnota“ jako u řádku popisky. */
export const WHERE = {
  type: 'array',
  items: WHEN,
  minItems: 1,
  maxItems: 6,
  description: 'popsat jen prvky, které splní všechny podmínky (pole labelType.fields); chybí = všechny',
} as const;
