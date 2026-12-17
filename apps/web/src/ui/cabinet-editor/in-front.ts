// Je před uživatelem editor skříně? (revize rozhraní R7 A, přepínač rozhrani-editory): aktivní okno je editor
// a nepracuje se vedle ve 3D okně. Podle toho se mění okolí okna – paleta, info box, řádek příkazů, spodní lišta.
import type { Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { windowCabinet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';

/** Skříň otevřená v aktivním okně editoru; null = jiné okno nebo vypnutý přepínač. */
export function editedCabinet(s: Session, r7 = flag('rozhrani-editory')): Cabinet | null {
  const id = r7 && !is3DFocused(s) ? windowCabinet(s, s.active) : null;
  return (id && s.model.cabinets?.[id]) || null;
}
