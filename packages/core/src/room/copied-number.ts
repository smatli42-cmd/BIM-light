// Číslo místnosti v kopii na jiném podlaží (zkušební stavby 10-1): vlastní číslo podle bytů („1A.01“, „101“)
// si nechá svůj tvar a vymění jen číslo podlaží na začátku („2A.01“, „201“).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from './types.ts';
import { allRooms, nextRoomNumber, storeyNumber } from './queries.ts';

/** Číslo, které dává program sám („1.02“) – v kopii se čísluje znovu od prvního volného. */
export const isAutoRoomNumber = (number: string): boolean => /^-?\d+\.\d+$/.test(number);

/** Číslo `number` z podlaží s číslem `from` převedené na podlaží `storeyId`; null = nejde nebo je obsazené. */
export function copiedRoomNumber(m: Model, number: string, from: string, storeyId: Id): string | null {
  const rest = number.slice(from.length);
  if (isAutoRoomNumber(number) || !number.startsWith(from) || rest.length < 2) return null;
  const next = storeyNumber(m, storeyId) + rest;
  return allRooms(m).some((r) => r.number === next) ? null : next;
}

/** Kopie místnosti `roomId` dostane číslo svého podlaží podle originálu `src`; dosavadní číslo se mezi obsazená nepočítá. */
export function withCopiedNumber(m: Model, src: Room | undefined, roomId: Id): Model {
  const { [roomId]: room, ...others } = m.rooms;
  if (!room) return m;
  const free = { ...m, rooms: others };
  const kept = src && copiedRoomNumber(free, src.number, storeyNumber(m, src.storeyId), room.storeyId);
  const number = kept ?? nextRoomNumber(free, room.storeyId);
  return { ...m, rooms: { ...m.rooms, [roomId]: { ...room, number } } };
}

/** Místnosti po přenosu změny mezi propojenými skupinami mají dál svoje čísla (`map` = dřívější → nová místnost). */
export function keepRoomNumbers(m: Model, prev: Model, map: ReadonlyMap<Id, Id>): Model {
  const kept = [...map].flatMap(([from, to]) => {
    const [was, now] = [prev.rooms[from], m.rooms[to]];
    return was && now && was.number !== now.number ? [[to, { ...now, number: was.number }] as const] : [];
  });
  return kept.length ? { ...m, rooms: { ...m.rooms, ...Object.fromEntries(kept) } } : m;
}
