// Barva plochy povrchu (základ 11): vždy přes funkci grafiky – fakta úpravy (kategorie covering, typ,
// materiál, stav a varianta místnosti) → `surfaceColor` a průhlednost; jinak barva povrchu typu (Rozhodl
// Code 24: povrch typu, výchozí povrch materiálu, barva materiálu).
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { blendColor } from '../style/hatch-graphics.ts';
import { DEFAULT_HALFTONE } from '../style/layer-mode.ts';
import { DEFAULT_SURFACE_COLOR } from '../style/presets/defaults.ts';
import type { CoveringType } from './types.ts';
import { coveringColor } from './look.ts';

/** Fakta úpravy povrchu pro funkci grafiky (pravidla se ptají na typ, materiál, stav…). */
export function coveringFacts(room: Room, type: CoveringType): ElementFacts {
  return {
    id: `${room.id}/${type.id}`,
    category: 'covering',
    discipline: room.discipline,
    status: room.status,
    variant: variantKey(room.variant),
    typeId: type.id,
    materialIds: type.materialId ? [type.materialId] : [],
  };
}

export interface SurfaceLook {
  readonly visible: boolean;
  /** Barva #rrggbb; null = bez úpravy (3D použije materiál stěny / desky). */
  readonly color: string | null;
  /** Průhlednost 0–100 %. */
  readonly transparency: number;
}

/** Vzhled plochy s typem úpravy v pohledu (bez pohledu = barva povrchu typu). */
export function surfaceLook(
  model: Model,
  room: Room,
  typeId: string | null,
  view?: GraphicView,
): SurfaceLook {
  const type = typeId ? model.coveringTypes[typeId] : undefined;
  if (!type) return { visible: true, color: null, transparency: 0 };
  const own = coveringColor(model, type) ?? DEFAULT_SURFACE_COLOR;
  if (!view) return { visible: true, color: own, transparency: 0 };
  const e = resolveGraphics(model.display, view, coveringFacts(room, type)).effect;
  const color = e.surfaceColor ?? own;
  // Vrstva Úpravy povrchů Šedá (H1c): barva plochy zešedne jako čáry (prolnutí se šedí stylu).
  const layer = categoryState(model.display, view, 'covering');
  const grey = layer.halftone;
  const blend = (model.display.styles[view.styleId]?.halftone ?? DEFAULT_HALFTONE).blend;
  return {
    visible: e.visible && layer.visible,
    color: grey ? blendColor(color, blend) : color,
    transparency: e.surfaceTransparency ?? 0,
  };
}
