// Materiály a šrafy projektu pro kresbu půdorysu a řezu (šrafy v měřítku šraf stylu) – stěny, trámy, schodiště, sklopený řez.
import { scaleHatch } from '../hatch/scale.ts';
import type { Hatch } from '../hatch/types.ts';
import type { Model } from '../model/types.ts';
import type { DrawLookup } from '../wall/draw-hatch.ts';
import { styleOfView } from './effective.ts';
import type { GraphicView } from './types.ts';

export function drawLookup(model: Model, view: GraphicView): DrawLookup {
  const k = styleOfView(model.display, view).hatchScale ?? 1;
  const scaled = new Map<string, Hatch | undefined>();
  return {
    material: (id) => model.materials[id],
    hatch: (id) => {
      if (!scaled.has(id)) {
        const h = model.display.hatches[id];
        scaled.set(id, h && scaleHatch(h, k));
      }
      return scaled.get(id);
    },
  };
}
