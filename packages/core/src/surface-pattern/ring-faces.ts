// Plochy prvku tak, jak se kreslí: na holém zdivu má věnec zdi (ring-beam/level.ts) v líci vlastní pruh se svým
// materiálem. Pro uživatele zůstává líc jedna plocha (elementFaces) – přetře se i s věncem najednou.
import { clipRect, difference } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Element, Model } from '../model/types.ts';
import { ringLevel } from '../ring-beam/level.ts';
import { elementFaces, mayHavePattern, type ElementFace } from './faces.ts';

const WIDE = 1e7;

export function drawnFaces(model: Model, el: Element): ElementFace[] {
  const faces = elementFaces(model, el);
  const ring = el.category === 'wall' ? ringLevel(model, el) : null;
  if (!ring) return faces;
  return faces.flatMap((f) => {
    if (!f.core) return [f];
    const [z0, z1] = [ring.bottom - f.origin.z, ring.top - f.origin.z];
    const zone: Vec2[] = [
      { x: -WIDE, y: z0 },
      { x: WIDE, y: z0 },
      { x: WIDE, y: z1 },
      { x: -WIDE, y: z1 },
    ];
    const layerMaterialId = ring.materialId;
    // Přetřená plocha: nátěr jde i přes beton. V kresbě stačí celá plocha, pruh dá barvu jen tělesu věnce ve 3D.
    if (f.painted) return [f, { ...f, layerMaterialId, clipInView: true, region: [] }];
    const appearanceId = model.materials[layerMaterialId]?.appearanceId ?? null;
    return [
      { ...f, clipInView: true, region: difference([...f.region], [zone]) },
      {
        ...{ ...f, layerMaterialId, appearanceId, override: null, clipInView: true },
        region: clipRect([...f.region], zone),
      },
    ];
  });
}

/** Jako mayHavePattern, i s povrchem betonu věnce. */
export const mayDrawPattern = (model: Model, el: Element): boolean =>
  mayHavePattern(model, el) ||
  (el.category === 'wall' &&
    !!el.ringBeam &&
    !!model.materials[ringLevel(model, el)?.materialId ?? '']?.appearanceId);
