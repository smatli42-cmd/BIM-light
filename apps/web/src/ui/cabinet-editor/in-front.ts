// Je před uživatelem editor skříně? (revize rozhraní R7 A): aktivní okno je editor
// a nepracuje se vedle ve 3D okně. Podle toho se mění okolí okna – paleta, info box, řádek příkazů, spodní lišta.
import type { Cabinet } from '@bim-light/core';
import { windowCabinet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { is3DFocused } from '../../view3d/state.ts';

/** Skříň otevřená v aktivním okně editoru; null = jiné okno. */
export function editedCabinet(s: Session): Cabinet | null {
  const id = !is3DFocused(s) ? windowCabinet(s, s.active) : null;
  return (id && s.model.cabinets?.[id]) || null;
}
