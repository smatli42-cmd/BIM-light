// Povrchová šrafa povrchu pro kresbu (navrh-povrchove-srafy 4.2, 4.3): modelová šrafa, natočení a čára.
// Viditelnost a typ čáry dává položka kresby z funkce grafiky (základ 11), pero a barvu povrch (přepsaná
// barva čar, jinak odvozená z barvy povrchu jako u šrafy řezu), dokud je nenastaví položka.
import type { Stroke } from '../drawing/primitives.ts';
import type { Hatch } from '../hatch/types.ts';
import type { Id } from '../ids/index.ts';
import { appearanceHatch } from '../appearance/pattern.ts';
import { findAppearance } from '../appearance/project.ts';
import { LINES_TO_BLACK, mixColor } from '../material/colors.ts';
import type { Model } from '../model/types.ts';
import { blendColor } from '../style/hatch-graphics.ts';
import type { ItemLine } from '../style/items/types.ts';
import { patternPitch } from './lines.ts';

export interface SurfacePattern {
  readonly hatch: Hatch;
  readonly angle: number;
  readonly stroke: Stroke;
}

/** Mez hustoty (Rozhodl Code 12): rozteč vzoru na papíře pod 0,5 mm se nekreslí. */
export const MIN_PATTERN_PAPER_MM = 0.5;

/** Je vzor v měřítku 1 : scale dost řídký na kreslení? */
export const patternReadable = (h: Hatch, scale: number): boolean =>
  patternPitch(h) / Math.max(1, scale) >= MIN_PATTERN_PAPER_MM;

/** Šedá povrchových šraf (H1c): barva povrchu prolnutá s bílou podle položky z funkce grafiky. */
const blended = (color: string, blend: number | undefined): string =>
  blend === undefined ? color : blendColor(color, blend);

/**
 * Povrchová šrafa povrchu (navrh-povrchove-srafy 4.2), nebo null (povrch bez šrafy, kreslicí šrafa, skrytá
 * položka, vzor v měřítku příliš hustý). Pero a barvu čar dává položka kresby, když ji
 * někdo nastavil, jinak povrch (jeho barva čar, bez ní tmavší barva povrchu).
 */
export function surfacePatternOf(
  model: Model,
  appearanceId: string | null,
  item: ItemLine | null,
  scale: number,
): SurfacePattern | null {
  const a = appearanceId ? findAppearance(model.display, appearanceId) : undefined;
  if (!a || !item) return null;
  const hatch = appearanceHatch(model.display, a);
  if (!hatch || !patternReadable(hatch, scale)) return null;
  return {
    hatch,
    angle: a.angle,
    stroke: {
      pen: item.set?.pen ? item.stroke.pen : (a.pen ?? item.stroke.pen),
      // Barva nastavená položkou už je případnou šedou prolnutá (funkce grafiky).
      color: item.set?.color
        ? item.stroke.color
        : blended(a.lineColor ?? mixColor(a.color, 0, LINES_TO_BLACK), item.blend),
      lineType: item.stroke.lineType,
    },
  };
}

/** Výchozí povrch materiálu (null = materiál nemá). */
export const materialAppearance = (model: Model, materialId: Id | null): string | null =>
  (materialId && model.materials[materialId]?.appearanceId) || null;
