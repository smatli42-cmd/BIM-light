// Vzhled razítka místnosti v pohledu z položky kresby `room.stamp` (NZ6): údaje v pořadí, velikosti na papíře,
// písmo a barva. Jedno místo pro kresbu, výběr klikem i začátek odkazové čáry.
import type { Model } from '../model/types.ts';
import { cleanFontName } from '../style/drawing-font.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { View } from '../view/types.ts';
import { roomFacts } from './facts.ts';
import type { RoomStampField } from './stamp-fields.ts';
import type { Room } from './types.ts';

export interface StampSizes {
  /** Výška čísla a ostatních řádků (mm na papíře) a řádkování (× výška). */
  readonly numberSize: number;
  readonly size: number;
  readonly spacing: number;
}

export interface StampLook extends StampSizes {
  readonly visible: boolean;
  readonly fields: readonly RoomStampField[];
  /** Místnost s podhledem má u plochy i světlou výšku, i když v údajích není. */
  readonly ceilingHeight: boolean;
  readonly font: string | null;
  readonly color: string;
}

export function stampLook(g: GraphicsResult): StampLook {
  const s = g.itemState('room.stamp');
  return {
    visible: s.visible,
    fields: s.options['fields'] as readonly RoomStampField[],
    ceilingHeight: s.options['ceilingHeight'] !== false,
    numberSize: Number(s.options['numberSize']),
    size: Number(s.options['size']),
    spacing: Number(s.options['spacing']),
    font: cleanFontName(String(s.options['font'] ?? '')),
    color: s.color,
  };
}

export const stampLookIn = (m: Model, view: View, r: Room): StampLook =>
  stampLook(resolveGraphics(m.display, view, roomFacts(m, r)));
