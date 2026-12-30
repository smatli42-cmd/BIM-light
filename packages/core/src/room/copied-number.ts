// Číslo místnosti v kopii na jiném podlaží (zkušební stavby 10-1): vlastní číslo podle bytů („1A.01“, „101“)
// si nechá svůj tvar a vymění jen číslo podlaží na začátku („2A.01“, „201“).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRooms, storeyNumber } from './queries.ts';

/** Číslo, které dává program sám („1.02“) – v kopii se čísluje znovu od prvního volného. */
export const isAutoRoomNumber = (number: string): boolean => /^-?\d+\.\d+$/.test(number);

/** Číslo `number` z podlaží s číslem `from` převedené na podlaží `storeyId`; null = nejde nebo je obsazené. */
export function copiedRoomNumber(m: Model, number: string, from: string, storeyId: Id): string | null {
  const rest = number.slice(from.length);
  if (isAutoRoomNumber(number) || !number.startsWith(from) || rest.length < 2) return null;
  const next = storeyNumber(m, storeyId) + rest;
  return allRooms(m).some((r) => r.number === next) ? null : next;
}
