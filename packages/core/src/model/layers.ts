// Vrstvy skladby prvku bez ohledu na druh (stěna = všechny pásy typu, deska a střecha = skladba typu,
// trám = jedna „vrstva“ materiálu typu).
// Používá grafika (materiál ve skladbě), výkazy a hledání.
import type { WallLayer } from '../wall-type/types.ts';
import type { Element, Model } from './types.ts';

export function elementLayers(model: Model, el: Element): readonly WallLayer[] {
  if (el.category === 'slab') {
    const t = model.slabTypes[el.typeId];
    return (t && model.compositions[t.compositionId]?.layers) || [];
  }
  if (el.category === 'roof') {
    const t = model.roofTypes[el.typeId];
    return (t && model.compositions[t.compositionId]?.layers) || [];
  }
  if (el.category === 'beam') {
    const t = model.beamTypes[el.typeId];
    return t
      ? [{ materialId: t.materialId, thickness: t.width, function: 'core', extendTop: 0, extendBottom: 0 }]
      : [];
  }
  return model.wallTypes[el.typeId]?.bands.flatMap((b) => b.layers) ?? [];
}
