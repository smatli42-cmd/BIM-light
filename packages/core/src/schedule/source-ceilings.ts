// Výpis a legenda podhledů: tytéž řádky (ceiling/quantities.ts) s množstvím v textu na výkres (podhledy P6) i s čísly
// ve sloupcích Plocha, Délka a Počet do tabulky pro rozpočet (P8).
import { boxRooms, wholeBoxes, type BoxPart } from '../beam-box/quantities.ts';
import { solvedBoxes, type BoxSolved } from '../beam-box/solve.ts';
import { decimalText } from '../geometry/round.ts';
import {
  CEILING_OPENING_LIMIT,
  ceilingQuantities,
  sheetQuantities,
  keepsOpenings,
  type CeilingQuantity,
} from '../ceiling/quantities.ts';
import { solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { ceilingLegend, ceilingLegendView } from '../ceiling-sheet/legend.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { conditionsOf, rowPasses } from './conditions.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { TOTAL_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

const fixed = (v: number) => decimalText(v, 2).replace(/\B(?=(\d{3})+,)/g, '\u00a0');
const meters = (mm: number) => `${fixed(mm / 1000)} m`;
const squares = (mm2: number) => `${fixed(mm2 / 1e6)} m²`;

interface Placed {
  readonly storeyId: Id;
  readonly status: Status;
  readonly variant: VariantRef;
}

function passes(m: Model, def: ScheduleDef): (x: Placed) => boolean {
  const storey = m.views[def.filter.viewId ?? '']?.storeyId;
  const storeys = storey ? [storey] : def.filter.storeyIds;
  return (x) =>
    (def.filter.variants === 'all' || x.variant.kind === 'main') &&
    (!storeys.length || storeys.includes(x.storeyId)) &&
    (!def.filter.statuses.length || def.filter.statuses.includes(x.status));
}

function chosen(m: Model, def: ScheduleDef): CeilingSolved[] {
  const ok = passes(m, def);
  return solvedCeilings(m).filter((s) => ok(s.ceiling));
}

/** Kaslíky na trám ve výpisu: jsou v něm i tam, kde podhled není. */
function chosenBoxes(m: Model, def: ScheduleDef): BoxSolved[] {
  const ok = passes(m, def);
  return solvedBoxes(m).filter((b) => ok(b.box));
}

/** Sloupce s čísly; výpis s nimi má navíc napojení na stěny a součty čel a kusů. */
const NUMBERS = ['area', 'length', 'count'] as const;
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

const OUTSIDE = 'Mimo místnosti';
const roomName = ({ room }: Pick<CeilingSolved, 'room'>) =>
  room ? `${room.number} ${room.name}`.trim() : OUTSIDE;

interface RoomPart {
  readonly room: string;
  readonly list: readonly CeilingSolved[];
  readonly boxes: readonly BoxPart[];
}

/** Podhledy a kaslíky po místnostech, když je výpis podle místnosti dělí; jinak všechny dohromady. */
function byRoom(m: Model, def: ScheduleDef): RoomPart[] {
  const list = chosen(m, def);
  const solved = chosenBoxes(m, def);
  // Samotné řazení podle místnosti výpis nedělí, změnily by se dřív založené výkazy.
  const used = [...def.fields, ...def.groupBy, ...conditionsOf(def).map((c) => c.field)];
  if (!used.includes('room')) return [{ room: '', list, boxes: wholeBoxes(solved) }];
  const parts = solved.flatMap((b) => {
    const shares = boxRooms(m, b);
    if (!shares.length) return [{ room: OUTSIDE, solved: b, share: 1 }];
    return shares.map((x) => ({
      room: roomName({ room: m.rooms[x.roomId] ?? null }),
      solved: b,
      share: x.share,
    }));
  });
  const names = [...new Set([...list.map(roomName), ...parts.map((p) => p.room)])];
  return names
    .sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }))
    .map((n) => ({
      room: n,
      list: list.filter((s) => roomName(s) === n),
      boxes: parts.filter((p) => p.room === n),
    }));
}

/** Z čeho se skládají součty výpisu. */
const TOTAL_OF: Partial<Record<CeilingQuantity['kind'], readonly CeilingQuantity['kind'][]>> = {
  area: ['level', 'slope'],
  faces: ['edge', 'box'],
  pieces: ['fixture'],
};

/** Řádky jedné místnosti po podmínkách filtru; součet každého stavu sečte jen řádky, které prošly. */
function passed(def: ScheduleDef, room: string, list: readonly CeilingQuantity[]): ScheduleRow[] {
  const all = list.map((q) => ({ q, row: { ...cells(q), room } as ScheduleRow }));
  if (!conditionsOf(def).length) return all.map((x) => x.row);
  const passes = rowPasses(CEILINGS_SOURCE, def);
  let block: CeilingQuantity[] = [];
  let closed = false;
  return all.flatMap(({ q, row }) => {
    const parts = TOTAL_OF[q.kind];
    if (!parts) {
      // Řádek po součtech začíná další stav.
      if (closed) block = [];
      closed = false;
      if (!passes(row)) return [];
      block.push(q);
      return [row];
    }
    closed = true;
    const own = block.filter((x) => parts.includes(x.kind));
    if (!own.length) return [];
    const key = q.kind === 'pieces' ? 'count' : 'area';
    return [{ ...cells({ ...q, [key]: own.reduce((n, x) => n + (x[key] ?? 0), 0) }), room } as ScheduleRow];
  });
}

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const full = hasNumbers(def.fields);
  return byRoom(m, def)
    .flatMap(({ room, list, boxes }) =>
      passed(def, room, (full ? ceilingQuantities : sheetQuantities)(m, list, def.minOpeningArea, boxes)),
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
  defaultMinOpening: (fields) => (hasNumbers(fields) ? CEILING_OPENING_LIMIT : 0),
  rows,
  ownConditions: true,
  notes: (m, def) => [
    'Výšky podhledů jsou výšky spodního líce nad podlahou ±0,000.',
    ...(hasNumbers(def.fields) && keepsOpenings(m, chosen(m, def), def.minOpeningArea)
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
