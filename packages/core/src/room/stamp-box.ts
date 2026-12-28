// Rámeček razítka místnosti na výkrese (půlrozměry v mm modelu): zásah myší a popisky, které mu uhýbají.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { fittedStampLines, stampCenter, stampLayout } from './draw.ts';
import type { RoomGeometry } from './geometry.ts';
import { stampLookIn } from './stamp-look.ts';
import type { Room } from './types.ts';

export interface StampBox {
  readonly at: Vec2;
  readonly halfW: number;
  readonly halfH: number;
}

/** null = razítko se v pohledu nekreslí. */
export function stampBox(m: Model, view: View, r: Room, g: RoomGeometry | undefined): StampBox | null {
  const look = stampLookIn(m, view, r);
  const b = g && look.visible && stampLayout(fittedStampLines(m, r, g, look, view.scale), view.scale, look);
  return b ? { at: stampCenter(r), halfW: b.halfW, halfH: b.halfH } : null;
}
