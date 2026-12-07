// Výkres jedné stěny, jejíž stěna zmizela (fronta-nalezu R1207-5): pohled zůstává (Revit, STAV-povrchy
// Rozhodl Code 8), ale musí jít poznat – dotaz ho ohlásí a příkaz roomElevation.update ho přesměruje.
import type { Model } from '../model/types.ts';
import { elevationPanels } from './panels.ts';
import type { RoomElevation } from './types.ts';

/** true = pohled jedné stěny, která už místnost neohraničuje (smazaná, posunutá); celá místnost nikdy. */
export function faceMissing(m: Model, e: RoomElevation): boolean {
  const room = m.rooms[e.roomId];
  if (e.face === null || !room) return false;
  try {
    return elevationPanels(m, room, e.face, e.scale).length === 0;
  } catch {
    return false;
  }
}
