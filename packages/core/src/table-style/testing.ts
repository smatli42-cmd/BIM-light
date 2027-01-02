// Zkušební projekt testů stylů tabulek: tři místnosti na dvou podlažích. Data jsou vymyšlená.
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawScheduleTable } from '../sheet/schedule-drawing.ts';
import { tablePlaces } from '../sheet/schedule-preview.ts';
import { fixture } from '../testing/fixture.ts';
import { scheduleStyle } from './resolve.ts';

export const T = 'STAV-styly-tabulek';
export const ROOMS = 'rooms';

/** Tři místnosti na dvou podlažích a tabulka místností se skupinami a součtem. */
export function project() {
  const f = fixture();
  const [upper = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 2800 });
  const room = (storeyId: string, x: number, number: string, name: string) => {
    const outline = [vec(x, 0), vec(x + 4000, 0), vec(x + 4000, 3000), vec(x, 3000)];
    f.run('wall.chain', { storeyId, typeId: f.type('Zdivo 300'), closed: true, points: outline });
    const [id] = f.run('room.create', { storeyId, point: vec(x + 2000, 1500) });
    f.run('room.update', { roomId: id, number, name });
  };
  room(f.storeyId, 0, '1.01', 'Zádveří');
  room(f.storeyId, 6000, '1.02', 'Obývací pokoj s kuchyňským koutem');
  room(upper, 0, '2.01', 'Ložnice');
  const make = (source: string, extra = {}) =>
    f.run('schedule.create', { source, name: source, ...extra })[0] ?? '';
  const id = make(ROOMS, { fields: ['number', 'name', 'area'], groupBy: ['storey'] });
  const other = make('furniture', { fields: ['mark', 'name', 'count'] });
  const draw = (scheduleId = id): readonly Primitive[] =>
    drawScheduleTable(f.model, scheduleId)?.primitives ?? [];
  const look = (params: object, scheduleId = id) => f.run('schedule.setLook', { scheduleId, ...params });
  const style = (scheduleId = id) => {
    const def = f.model.schedules[scheduleId];
    if (!def) throw new Error(scheduleId);
    return scheduleStyle(f.model, def);
  };
  const places = (scheduleId = id) => {
    const p = tablePlaces(f.model, scheduleId);
    if (!p) throw new Error(scheduleId);
    return p;
  };
  return { f, id, other, draw, look, style, places };
}

export const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p] : []));
export const lines = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'line' ? [p] : []));
export const fills = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'fill' ? [p] : []));
export const must = <V>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('chybí');
  return v;
};
export const width = (x: { x0: number; x1: number } | undefined) => (x ? x.x1 - x.x0 : 0);
