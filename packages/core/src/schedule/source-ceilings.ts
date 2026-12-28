// Výpis a legenda podhledů: tytéž řádky (ceiling/quantities.ts) s množstvím v textu na výkres (podhledy P6) i s čísly
// ve sloupcích Plocha, Délka a Počet do tabulky pro rozpočet (P8).
import {
  CEILING_OPENING_LIMIT,
  ceilingQuantities,
  keepsOpenings,
  type CeilingQuantity,
} from '../ceiling/quantities.ts';
import { solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { ceilingLegend, ceilingLegendView } from '../ceiling-sheet/legend.ts';
import type { Model } from '../model/types.ts';
import { num, roundDecimals, text, type ScheduleSourceDef } from './fields.ts';
import { TOTAL_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

const fixed = (v: number) =>
  roundDecimals(v, 2)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+,)/g, '\u00a0');
const meters = (mm: number) => `${fixed(mm / 1000)} m`;
const squares = (mm2: number) => `${fixed(mm2 / 1e6)} m²`;

function chosen(m: Model, def: ScheduleDef): CeilingSolved[] {
  const storey = m.views[def.filter.viewId ?? '']?.storeyId;
  const storeys = storey ? [storey] : def.filter.storeyIds;
  return solvedCeilings(m).filter(
    (s) =>
      (def.filter.variants === 'all' || s.ceiling.variant.kind === 'main') &&
      (!storeys.length || storeys.includes(s.ceiling.storeyId)) &&
      (!def.filter.statuses.length || def.filter.statuses.includes(s.ceiling.status)),
  );
}

/** Sloupce s čísly; výpis s nimi má navíc napojení na stěny a součty čel a kusů. */
const NUMBERS = ['area', 'length', 'count'] as const;
const FULL_ONLY: readonly CeilingQuantity['kind'][] = ['wall', 'faces', 'pieces'];
const hasNumbers = (fields: readonly string[]) => NUMBERS.some((k) => fields.includes(k));

/** Množství jedním textem na výkres: délka, plocha, nebo kusy. */
function amount({ length, area, count }: CeilingQuantity): string {
  if (length !== undefined) return meters(length);
  return area === undefined ? `${count ?? 0} ks` : squares(area);
}

function cells(q: CeilingQuantity): Omit<ScheduleRow, 'order'> {
  const size = q.level ?? (q.length !== undefined && q.area !== undefined ? squares(q.area) : '');
  return {
    ...{ mark: q.mark, text: q.text, size, amount: amount(q), level: q.level ?? '' },
    ...(q.area !== undefined && { area: q.area / 1e6 }),
    ...(q.length !== undefined && { length: q.length / 1000 }),
    ...(q.count !== undefined && { count: q.count }),
    ...(['area', 'faces', 'pieces'].includes(q.kind) && { [TOTAL_CELL]: true }),
  };
}

const roomName = ({ room }: CeilingSolved) =>
  room ? `${room.number} ${room.name}`.trim() : 'Mimo místnosti';

/** Podhledy po místnostech, když je výpis podle místnosti dělí; jinak všechny dohromady. */
function byRoom(def: ScheduleDef, list: readonly CeilingSolved[]): [string, CeilingSolved[]][] {
  if (![...def.fields, ...def.groupBy].includes('room')) return [['', [...list]]];
  const names = [...new Set(list.map(roomName))].sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }));
  return names.map((n) => [n, list.filter((s) => roomName(s) === n)]);
}

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const full = hasNumbers(def.fields);
  return byRoom(def, chosen(m, def))
    .flatMap(([room, list]) =>
      ceilingQuantities(m, list, def.minOpeningArea)
        .filter((q) => full || !FULL_ONLY.includes(q.kind))
        .map((q) => ({ ...cells(q), room })),
    )
    .map((r, order) => ({ ...(r as ScheduleRow), order }));
}

const ORDER = num('order', 'Pořadí', '', 0, false);

export const CEILINGS_SOURCE: ScheduleSourceDef = {
  label: 'Podhledy',
  fields: [
    text('room', 'Místnost'),
    text('mark', 'Ozn.'),
    text('text', 'Popis'),
    { ...text('size', 'Výška / plocha'), right: true },
    { ...text('amount', 'Množství'), right: true },
    { ...text('level', 'Výška'), right: true },
    // V součtu by se sešly různé položky, součty dávají vlastní řádky zdroje.
    num('area', 'Plocha', 'm²', 2, false),
    num('length', 'Délka', 'm', 2, false),
    num('count', 'Počet', 'ks', 0, false),
    ORDER,
  ],
  defaultFields: ['mark', 'text', 'size', 'amount'],
  defaultSortBy: 'order',
  defaultMinOpening: CEILING_OPENING_LIMIT,
  rows,
  notes: (m, def) => [
    'Výšky podhledů jsou výšky spodního líce nad podlahou ±0,000.',
    ...(keepsOpenings(m, chosen(m, def), def.minOpeningArea)
      ? [`Otvory do ${String(def.minOpeningArea).replace('.', ',')} m² se od plochy neodečítají.`]
      : []),
  ],
};

/** Výpis podhledů pro rozpočet: čísla ve sloupcích, celý projekt; zakládá ho tlačítko Otevřít výpis. */
export const CEILING_BUDGET = {
  name: 'Výpis podhledů pro rozpočet',
  source: 'ceilings',
  fields: ['mark', 'text', 'level', 'area', 'length', 'count'],
} as const;

/** Už založený výpis pro rozpočet. */
export const ceilingBudgetOf = (m: Model): ScheduleDef | undefined =>
  Object.values(m.schedules).find((d) => d.source === 'ceilings' && !d.filter.viewId && hasNumbers(d.fields));

export const CEILING_LEGEND_SOURCE: ScheduleSourceDef = {
  label: 'Legenda podhledů',
  fields: [text('label', 'Význam'), ORDER],
  defaultFields: ['label'],
  defaultSortBy: 'order',
  rows: (m, def) => {
    const v = ceilingLegendView(m, def);
    return v ? ceilingLegend(m, v).map((r, order) => ({ label: r.label, order })) : [];
  },
};
