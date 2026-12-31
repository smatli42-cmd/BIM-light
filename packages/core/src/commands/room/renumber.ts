// Příkaz room.renumber (návrhy 30. 12., A15): místnosti podlaží dostanou čísla v řadě po řádcích zleva shora.
// Výpisy a popisky čtou číslo z místnosti; výkresu místnosti se opraví číslo na začátku názvu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putRooms } from '../../model/update.ts';
import {
  canStartNumbers,
  firstRoomNumber,
  renumberedRooms,
  type RoomNumbering,
} from '../../room/renumber.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Výkresy místností pojmenované číslem („1.05 Kuchyně – rozvinutý pohled“) jdou s novým číslem. */
function renamedDrawings(m: Model, changed: readonly RoomNumbering[]): Model {
  const to = new Map(changed.map((c) => [c.room.id, c]));
  const next = Object.values(m.roomElevations).flatMap((e) => {
    const c = to.get(e.roomId);
    if (!c?.room.number || !e.name.startsWith(`${c.room.number} `)) return [];
    return [[e.id, { ...e, name: c.number + e.name.slice(c.room.number.length) }] as const];
  });
  return next.length ? { ...m, roomElevations: { ...m.roomElevations, ...Object.fromEntries(next) } } : m;
}

export const roomRenumber = defineCommand<{ storeyId: Id; start?: string }>({
  name: 'room.renumber',
  label: 'Přečíslovat místnosti',
  description:
    'Očísluje místnosti jednoho podlaží v řadě po řádcích zleva shora (bourané nakonec). start = první číslo, ' +
    'končí číslicí (výchozí „1.01“ v 1.NP; „1.10“ dá 1.10, 1.11…; „101“ dá 101, 102…). Číslo obsazené na jiném ' +
    'podlaží přeskočí. Ostatní podlaží se nemění. Vrací hlášku s počtem a rozsahem; čísla čte room.list.',
  group: 'Místnost',
  params: S.object(
    { storeyId: S.id, start: { type: 'string', description: 'první číslo řady, např. 1.01' } },
    ['storeyId'],
  ),
  run(model, p) {
    const storey = storeyOf(model, p.storeyId);
    const start = p.start?.trim() || firstRoomNumber(model, storey.id);
    if (!canStartNumbers(start)) fail('invalid', 'První číslo musí končit číslicí, např. 1.01');
    const all = renumberedRooms(model, storey.id, start);
    if (!all.length) fail('invalid', `Na podlaží ${storey.name} nejsou místnosti`);
    const changed = all.filter((c) => c.room.number !== c.number);
    if (!changed.length) return { model, notes: ['Místnosti už mají čísla v řadě, nic se nezměnilo.'] };
    const m = putRooms(
      model,
      changed.map((c) => ({ ...c.room, number: c.number })),
    );
    const range = [...new Set([all[0]?.number, all.at(-1)?.number])].join('–');
    return {
      model: renamedDrawings(m, changed),
      notes: [`Nová čísla na podlaží ${storey.name}: ${range} (změněno ${changed.length} z ${all.length}).`],
    };
  },
});
