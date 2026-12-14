// Výkaz Spotřebiče (STAV-nabytek-spotrebice S1 6; základ 8 – výkaz jako ostatní): řádek = vestavný spotřebič
// s druhem, označením typu, výrobcem, kódem, rozměrem, nikou, přípojkami, místností a skříní. Filtr podlaží
// a místností; bez rozpisu se stejné kusy sečtou do počtu.
import { allApplianceFacts } from '../appliance/facts.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  return allApplianceFacts(m).flatMap((x): ScheduleRow[] => {
    const el = m.items?.[x.id];
    if (!el) return [];
    if (f.storeyIds.length && !f.storeyIds.includes(x.storeyId)) return [];
    if (f.roomIds?.length && !(x.roomId && f.roomIds.includes(x.roomId))) return [];
    if (f.statuses.length && !f.statuses.includes(el.status)) return [];
    if (f.variants !== 'all' && el.variant.kind !== 'main') return [];
    return [
      {
        mark: x.mark,
        kind: x.kind,
        name: x.name,
        maker: x.maker,
        code: x.code,
        size: x.size,
        niche: x.niche,
        front: x.front,
        connections: x.connections,
        storey: x.storey,
        room: x.room,
        cabinet: x.cabinet,
        count: 1,
        status: STATUS_LABELS[el.status],
        variant: variantLabel(m, el),
      },
    ];
  });
}

export const APPLIANCES_SOURCE: ScheduleSourceDef = {
  label: 'Spotřebiče',
  fields: [
    text('mark', 'Označení'),
    text('kind', 'Druh'),
    text('name', 'Název'),
    text('maker', 'Výrobce'),
    text('code', 'Kód'),
    text('size', 'Rozměry š × h × v'),
    text('niche', 'Nika š × v × h'),
    text('front', 'Čelo'),
    text('connections', 'Přípojky'),
    text('storey', 'Podlaží'),
    text('room', 'Místnost'),
    text('cabinet', 'Skříň'),
    num('count', 'Počet', 'ks', 0),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  defaultFields: [
    'mark',
    'kind',
    'maker',
    'code',
    'size',
    'niche',
    'connections',
    'room',
    'cabinet',
    'count',
  ],
  defaultSortBy: 'mark',
  rows,
};
