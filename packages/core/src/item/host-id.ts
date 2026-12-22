// Hostitel uloženého kusu (skříň nebo pracovní deska) podle uložení v přihrádce nebo na ploše.
import type { Id } from '../ids/index.ts';
import { faceOf, slotOf } from './mount-types.ts';
import type { Item } from './types.ts';

/** Skříň, ve které nebo na jejímž dílci kus leží (u kusu na pracovní desce její id). */
export function itemHostId(it: Item): Id | undefined {
  const s = slotOf(it);
  if (s) return s.cabinetId;
  const f = faceOf(it);
  if (!f) return undefined;
  return 'worktop' in f.host ? f.host.worktop : f.host.board[0];
}
