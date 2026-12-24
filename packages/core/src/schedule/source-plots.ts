// Výkaz Pozemky (navrh-situace 6.6, S2 bod 4): řešený, dotčené a sousední pozemky a okolí s výměrou a druhem z katastru.
// Vlastník je prázdný, dokud ho nenapíše uživatel – program jména nikdy nestahuje.
import type { Model } from '../model/types.ts';
import { cadastreName, landText, plotRows, RELATION_NAMES } from '../site-plan/relation.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import type { ScheduleRow } from './types.ts';

const rows = (m: Model): ScheduleRow[] =>
  plotRows(m).map(({ parcel: p, relation, effect }, order) => ({
    relation: RELATION_NAMES[relation],
    cadastre: cadastreName(m, p.cadastre),
    number: p.number,
    ...(p.areaM2 !== null && { area: p.areaM2 }),
    land: landText(p),
    effect,
    owner: p.owner ?? '',
    order,
  }));

export const PLOTS_SOURCE: ScheduleSourceDef = {
  label: 'Pozemky',
  fields: [
    text('relation', 'Vztah'),
    text('cadastre', 'Katastrální území'),
    text('number', 'Parcela'),
    num('area', 'Výměra', 'm²', 0, false),
    text('land', 'Druh a využití'),
    text('effect', 'Čím je dotčená'),
    text('owner', 'Vlastník'),
    num('order', 'Pořadí', '', 0, false),
  ],
  defaultFields: ['relation', 'number', 'area', 'land', 'effect'],
  defaultSortBy: 'order',
  rows,
};
