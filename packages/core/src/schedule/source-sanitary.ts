// Výkaz Zařizovací předměty (návrh Značky 2D kap. 13, Z3; základ 8 – výkaz jako ostatní): řádek = předmět
// s funkcí zařizovací předmět (umyvadlo, WC, vana) s označením typu, názvem, rozměry, výškou odpadu,
// podlažím a místností. Bez rozpisu se stejné kusy sečtou do počtu (Revit Plumbing Fixture Schedule).
import { roomAt, roomLabel } from '../furniture/facts.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

const isFixture = (m: Model, it: Item) => m.itemTypes?.[it.typeId]?.function === 'fixture';

function row(m: Model, it: Item): ScheduleRow {
  const t = m.itemTypes?.[it.typeId];
  const s = itemShape(m, it);
  const o = itemOutline(m, it);
  const c = o.length
    ? { x: o.reduce((a, p) => a + p.x, 0) / o.length, y: o.reduce((a, p) => a + p.y, 0) / o.length }
    : it.point;
  const roomId = roomAt(m, allRoomGeometry(m, it.storeyId), c);
  const r = Math.round;
  const drain = it.params.drain;
  return {
    mark: it.mark?.trim() || (t?.mark ?? ''),
    name: t?.name ?? '',
    size: s ? `${r(s.width)} × ${r(s.depth)} × ${r(s.height)}` : '',
    ...(typeof drain === 'number' && { drain }),
    storey: m.storeys[it.storeyId]?.name ?? '',
    room: roomLabel(m, roomId),
    count: 1,
    status: STATUS_LABELS[it.status],
    variant: variantLabel(m, it),
  };
}

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  return Object.values(m.items ?? {}).flatMap((it): ScheduleRow[] => {
    if (!isFixture(m, it)) return [];
    if (f.storeyIds.length && !f.storeyIds.includes(it.storeyId)) return [];
    if (f.statuses.length && !f.statuses.includes(it.status)) return [];
    if (f.variants !== 'all' && it.variant.kind !== 'main') return [];
    const x = row(m, it);
    if (f.roomIds?.length && !f.roomIds.some((id) => roomLabel(m, id) === x.room)) return [];
    return [x];
  });
}

export const SANITARY_SOURCE: ScheduleSourceDef = {
  label: 'Zařizovací předměty',
  fields: [
    text('mark', 'Označení'),
    text('name', 'Název'),
    text('size', 'Rozměry š × h × v'),
    num('drain', 'Výška odpadu', 'mm', 0, false),
    text('storey', 'Podlaží'),
    text('room', 'Místnost'),
    num('count', 'Počet', 'ks', 0),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  defaultFields: ['mark', 'name', 'size', 'storey', 'room', 'count'],
  defaultSortBy: 'mark',
  rows,
};
