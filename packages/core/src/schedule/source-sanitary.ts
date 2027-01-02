// Výkaz Zařizovací předměty (návrh Značky 2D kap. 13, Z3; základ 8 – výkaz jako ostatní): řádek = předmět
// s funkcí zařizovací předmět (umyvadlo, WC, vana) s označením typu, názvem, rozměry, výškou odpadu,
// podlažím a místností. Bez rozpisu se stejné kusy sečtou do počtu (Revit Plumbing Fixture Schedule). Výpis a legenda
// (návrh zařizovacích předmětů Z6, fixture-list.ts) z něj berou popis, připojení, výrobek a značku; patří do nich i pračka
// a sušička.
import { dryerPart, FIXTURE_PICTURE } from '../fixture/list-picture.ts';
import { dryerFacts, listFacts } from '../fixture/list-facts.ts';
import { isListed } from '../fixture/listed.ts';
import { roomAt, roomLabel } from '../furniture/facts.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import { productOf } from '../item/product.ts';
import { hasDryerOnTop, STACKED_DRYER } from '../item/stacked.ts';
import type { Item } from '../item/types.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { long, num, text, type ScheduleField, type ScheduleSourceDef } from './fields.ts';
import { isFixtureList } from './fixture-list.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import { ELEMENT_CELL, FILTER_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

function roomOf(m: Model, it: Item) {
  const o = itemOutline(m, it);
  const c = o.length
    ? { x: o.reduce((a, p) => a + p.x, 0) / o.length, y: o.reduce((a, p) => a + p.y, 0) / o.length }
    : it.point;
  return roomAt(m, allRoomGeometry(m, it.storeyId), c);
}

function row(m: Model, it: Item, roomId: ReturnType<typeof roomOf>): ScheduleRow {
  const t = m.itemTypes?.[it.typeId];
  const s = itemShape(m, it);
  const r = Math.round;
  const drain = it.params.drain;
  const { maker, code } = productOf(t);
  return {
    [ELEMENT_CELL]: it.id,
    mark: it.mark?.trim() || (t?.mark ?? ''),
    name: t?.name ?? '',
    size: s ? `${r(s.width)} × ${r(s.depth)} × ${r(s.height)}` : '',
    ...(typeof drain === 'number' && { drain }),
    storey: m.storeys[it.storeyId]?.name ?? '',
    room: roomLabel(m, roomId),
    count: 1,
    status: STATUS_LABELS[it.status],
    variant: variantLabel(m, it),
    ...listFacts(m, it),
    maker,
    code,
  };
}

/**
 * Sušička na pračce jako další položka. Označení „PR1-SU“ se najde podle štítku pračky a nesplete se s označením
 * samostatné sušičky; výrobce a kód má typ jen jeden, patří pračce.
 */
function dryerRow(m: Model, it: Item, washer: ScheduleRow): ScheduleRow {
  const { size: _s, drain: _d, ...base } = washer;
  return {
    ...base,
    [ELEMENT_CELL]: dryerPart(it.id),
    mark: `${String(washer['mark'] ?? '')}-${STACKED_DRYER.label}`,
    name: 'Sušička',
    ...dryerFacts(m, it),
    maker: '',
    code: '',
  };
}

/** Řádky všech předmětů bez filtru (štítek předmětu). */
const allRows = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, ScheduleRow> =>
    new Map(
      Object.values(m.items ?? {}).flatMap((it) =>
        isListed(m, it) ? [[it.id, row(m, it, roomOf(m, it))] as const] : [],
      ),
    ),
);

/** Výpis podle makety: označení tučně, místnost jen číslem, počet pod nadpisem Ks. */
const listColumn = (def: ScheduleDef, f: ScheduleField): ScheduleField => {
  if (!isFixtureList(def)) return f;
  if (f.key === 'mark') return { ...f, bold: true };
  return f.key === 'count' ? { ...f, label: 'Ks', unit: '', right: true } : f;
};

/** Ve výpisu stačí číslo místnosti. */
const roomNumber = (m: Model, id: Id | null) => (id && m.rooms[id]?.number) || '';

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  const list = isFixtureList(def);
  // Pračka a sušička patří do výpisu; dřívější výkaz bez popisu a připojení se nemění.
  const listed = list
    ? (it: Item) => isListed(m, it)
    : (it: Item) => m.itemTypes?.[it.typeId]?.function === 'fixture';
  return Object.values(m.items ?? {}).flatMap((it): ScheduleRow[] => {
    if (!listed(it)) return [];
    if (f.storeyIds.length && !f.storeyIds.includes(it.storeyId)) return [];
    if (f.statuses.length && !f.statuses.includes(it.status)) return [];
    if (f.variants !== 'all' && it.variant.kind !== 'main') return [];
    const roomId = roomOf(m, it);
    // Podle místnosti samé: dvě místnosti mohou mít stejné číslo i název.
    if (f.roomIds?.length && !(roomId && f.roomIds.includes(roomId))) return [];
    const full = row(m, it, roomId);
    const own = list
      ? { ...full, room: roomNumber(m, roomId), [`${FILTER_CELL}room`]: full['room'] ?? '' }
      : full;
    return list && hasDryerOnTop(m, it) ? [own, dryerRow(m, it, own)] : [own];
  });
}

export const SANITARY_SOURCE: ScheduleSourceDef = {
  label: 'Zařizovací předměty',
  fields: [
    text('mark', 'Označení'),
    text('name', 'Název'),
    long('description', 'Popis', 70),
    text('size', 'Rozměry š × h × v'),
    text('dims', 'Rozměry'),
    { ...text('top', 'Výška'), right: true },
    text('connections', 'Připojení'),
    num('drain', 'Výška odpadu', 'mm', 0, false),
    text('storey', 'Podlaží'),
    text('room', 'Místnost'),
    num('count', 'Počet', 'ks', 0),
    text('maker', 'Výrobce'),
    text('code', 'Kód'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  defaultFields: ['mark', 'name', 'size', 'storey', 'room', 'count'],
  defaultSortBy: 'mark',
  column: listColumn,
  rows,
  picture: FIXTURE_PICTURE,
  values: allRows,
};
