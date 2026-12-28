// Výpis a legenda zařizovacích předmětů (Z6) jsou za přepínačem: bez něj zůstává nastavení jejich výkazu jako dřív.
import { FIXTURE_LIST, FIXTURE_LIST_FIELDS, type ScheduleSource } from '@bim-light/core';
import { flag } from '../flags.ts';

/** Výkaz předmětů bez přepínače: podoba, obrázek a nové sloupce se nenabízejí. */
export const listHidden = (source: ScheduleSource): boolean =>
  source === FIXTURE_LIST.source && !flag('zarizovaci-predmety');

/** Nabízí se sloupec? Zapnutý (projekt odjinud) jde vždy vypnout. */
export const columnShown = (source: ScheduleSource, field: string, on: boolean): boolean =>
  on || !listHidden(source) || !FIXTURE_LIST_FIELDS.includes(field);
