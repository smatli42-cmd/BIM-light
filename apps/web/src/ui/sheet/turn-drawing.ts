// Otočení kresby na listu z lišty, klávesou R a šipkami v info boxu (připomínka uživatele 2027-01-01): jeden
// příkaz sheet.rotateDrawing = jeden krok Zpět; rámeček drží střed (příkaz v jádře).
import type { Id, Sheet } from '@bim-light/core';
import { windowSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';
import type { IconName } from '../icons/paths.ts';
import { blockOn } from './sheet-ui.ts';

/** O kolik stupňů proti směru hodin. */
export type TurnBy = 90 | 180 | 270;

export const TURN_ITEMS = [
  { id: 'turn-left', by: 90, icon: 'rotate-left', label: 'O 90° doleva' },
  { id: 'turn-right', by: 270, icon: 'rotate', label: 'O 90° doprava' },
  { id: 'turn-half', by: 180, icon: 'rotate-half', label: 'O 180°' },
] as const satisfies readonly { id: string; by: TurnBy; icon: IconName; label: string }[];

/** Výkres v aktivním okně (ne editor razítka ani 3D okno) – tam Otočit patří kresbě na listu. */
export function sheetInFront(s: Session): Sheet | null {
  const sh = is3DFocused(s) ? null : windowSheet(s, s.active);
  return sh && !blockOn(s, sh.id) ? sh : null;
}

/** Otočí kresbu výkresu o `by`; když to nejde, řekne proč. */
export function turnDrawing(s: Session, sheetId: Id, drawingId: Id | null, by: TurnBy): void {
  const d = s.model.sheets[sheetId]?.drawings.find((x) => x.id === drawingId);
  if (!d) return s.toast('Nejdřív klikni na kresbu pohledu na výkrese, pak ji otoč.', 'bad');
  if (d.source.kind === 'schedule') return s.toast('Výkaz ani legenda se na listu neotáčejí.', 'bad');
  s.run('sheet.rotateDrawing', { sheetId, drawingId: d.id, rotation: ((d.rotation ?? 0) + by) % 360 });
}
