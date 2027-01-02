// Zdroj výkazu „místnosti“ (výpis místností, základ 8, prvky stavby 9): jeden řádek = jedna místnost;
// plocha podle ČSN 73 4301 (2 desetinná místa), obvod, výška a objem. Neuzavřená místnost má plochu 0
// a stav „neuzavřená“ (Revit „Not Enclosed“). Podkroví: plocha = započítaná část (světlá výška ≥ 1,30 m),
// zvlášť půdorys a nezapočítaná část, kontrola 2,30 m nad polovinou plochy.
import { hasMoreHeights } from '../ceiling/heights-text.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { finishText } from '../covering/finish.ts';
import { groupNameOf } from './source-groups.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import type { Room, RoomState } from '../room/types.ts';
import { areaSplit, levelText } from '../room/stamp.ts';
import { usedFields } from './conditions.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { ROOM_FINISH_FIELDS, roomFinishCells } from './room-finish-fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef } from './types.ts';

export const ROOM_STATE_LABELS: Readonly<Record<RoomState, string>> = {
  ok: '',
  'not-enclosed': 'neuzavřená',
  'in-wall': 'bod ve stěně',
  redundant: 'nadbytečná',
  invalid: 'vadné údaje',
};

/** Upozornění podkroví (ČSN 73 4301): nad méně než polovinou plochy světlá výška pod 2,30 m. */
export const LOW_HEADROOM = 'sv. v. ≥ 2,30 m pod polovinou plochy';

export function filteredRooms(m: Model, def: ScheduleDef): Room[] {
  const f = def.filter;
  return Object.values(m.rooms).filter(
    (r) =>
      (!f.storeyIds.length || f.storeyIds.includes(r.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(r.status)) &&
      (f.variants === 'all' || r.variant.kind === 'main'),
  );
}

/** Světlá výška: číslo, u místnosti s víc výškami rozsah „2400–2800“, bez mezer jako ostatní čísla výkazu, ať se správně řadí. */
function heightCell(m: Model, r: Room): number | string {
  const h = roomHeights(m, r);
  return hasMoreHeights(h) ? `${Math.round(h.clear)}–${Math.round(h.highest)}` : h.clear;
}

export const ROOMS_SOURCE: ScheduleSourceDef = {
  label: 'Místnosti',
  fields: [
    text('number', 'Číslo'),
    text('name', 'Název'),
    text('storey', 'Podlaží'),
    text('group', 'Skupina'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    text('category', 'Kategorie'),
    num('area', 'Plocha', 'm²', 2),
    num('floorArea', 'Plocha půdorysu', 'm²', 2),
    num('lowArea', 'Pod 1,30 m (nezapočteno)', 'm²', 2),
    num('livingArea', 'Plocha obytná', 'm²', 2),
    num('utilityArea', 'Plocha užitková', 'm²', 2),
    num('perimeter', 'Obvod', 'm', 2),
    num('height', 'Světlá výška', 'mm', 0, false),
    text('floorLevel', 'Výška podlahy'),
    num('volume', 'Objem', 'm³', 2),
    text('floorFinish', 'Podlaha'),
    text('wallFinish', 'Stěny'),
    text('ceilingFinish', 'Strop'),
    ...ROOM_FINISH_FIELDS,
    num('occupants', 'Počet osob', 'os.', 0),
    num('temperature', 'Teplota', '°C', 0, false),
    text('note', 'Poznámka'),
    text('check', 'Kontrola'),
    num('count', 'Počet', 'ks', 0),
  ],
  rows: (m, def) => {
    const geo = allRoomGeometry(m);
    // Pole výpisu povrchových úprav se počítají, jen když je výkaz má (plochy povrchů všech místností).
    const used = usedFields(def);
    const finish = ROOM_FINISH_FIELDS.some((f) => used.has(f.key));
    return filteredRooms(m, def).map((r) => {
      const g = geo.get(r.id);
      const ok = g?.state === 'ok';
      const split = areaSplit(m, r, ok ? g.area : 0);
      const p = r.props ?? {};
      const level = (m.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);
      return {
        number: r.number,
        name: r.name,
        storey: m.storeys[r.storeyId]?.name ?? '',
        group: groupNameOf(m, r.id),
        status: STATUS_LABELS[r.status],
        variant: variantLabel(m, r),
        category: m.roomCategories[r.categoryId ?? '']?.name ?? '',
        area: ok ? g.area / 1e6 : 0,
        floorArea: ok ? g.floorArea / 1e6 : 0,
        lowArea: ok ? (g.attic?.lowArea ?? 0) / 1e6 : 0,
        livingArea: split.living / 1e6,
        utilityArea: split.utility / 1e6,
        perimeter: ok ? g.perimeter / 1000 : 0,
        height: g ? heightCell(m, r) : 0,
        volume: ok ? g.volume / 1e9 : 0,
        floorLevel: Number.isFinite(level) ? levelText(level) : '',
        floorFinish: finishText(m, r, 'floorFinish') ?? '',
        wallFinish: finishText(m, r, 'wallFinish') ?? '',
        ceilingFinish: finishText(m, r, 'ceilingFinish') ?? '',
        occupants: p.occupants ?? 0,
        temperature: p.temperature ?? '',
        note: p.note ?? '',
        check: g?.attic?.lowHeadroom ? LOW_HEADROOM : ROOM_STATE_LABELS[g?.state ?? 'not-enclosed'],
        count: 1,
        ...(finish && roomFinishCells(m, r)),
      };
    });
  },
};
