// Povrchová šrafa materiálu pro kresbu (navrh-povrchove-srafy 4.2, 4.3): modelová šrafa, natočení a čára.
// Viditelnost a typ čáry dává položka kresby z funkce grafiky (základ 11), pero a barvu materiál (jako šrafa
// řezu: přepsaná barva, jinak odvozená z barvy materiálu).
import type { Stroke } from '../drawing/primitives.ts';
import { findHatch } from '../hatch/project.ts';
import type { Hatch } from '../hatch/types.ts';
import type { Id } from '../ids/index.ts';
import { materialLines } from '../material/colors.ts';
import type { Model } from '../model/types.ts';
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

/**
 * Povrchová šrafa materiálu, nebo null (materiál bez povrchové šrafy, kreslicí šrafa, skrytá položka, vzor
 * v měřítku příliš hustý).
 */
export function surfacePatternOf(
  model: Model,
  materialId: Id | null,
  item: ItemLine | null,
  scale: number,
): SurfacePattern | null {
  const m = materialId ? model.materials[materialId] : undefined;
  if (!m?.surfaceHatchId || !item) return null;
  const hatch = findHatch(model.display, m.surfaceHatchId);
  if (hatch?.units !== 'model' || !patternReadable(hatch, scale)) return null;
  return {
    hatch,
    angle: m.surfaceHatchAngle ?? 0,
    stroke: {
      pen: m.surfaceHatchPen ?? item.stroke.pen,
      color: m.surfaceLineColor ?? materialLines(m),
      lineType: item.stroke.lineType,
    },
  };
}
