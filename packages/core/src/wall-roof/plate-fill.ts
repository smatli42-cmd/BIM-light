// Výplň kolem pozednice jako díl zdi: materiál a hranoly pro řez, půdorys, 3D a výkaz (navrh-podkrovi-detaily 1).
import { planePolygon, clipRect, polygonsArea } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { basicMaterial } from '../material/named.ts';
import type { Model } from '../model/types.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { plateFillPrisms } from './attach.ts';
import { fillWithoutOpenings } from './plate-openings.ts';
import { plateZone } from './plate-zone.ts';
import type { Prism } from './prisms.ts';

export const PLATE_FILL_NAME = 'výplň kolem pozednice';

/** Materiál výplně: nejtlustší izolace zdi, bez ní minerální vata (Rozhodl Code 2), jinak materiál nosné vrstvy. */
export function plateFillMaterial(model: Model, wall: Wall): Id {
  const layers = wallSection(model, wall).layers.map((l) => l.layer);
  const own = layers
    .filter((l) => l.function !== 'core' && model.materials[l.materialId]?.category === 'Izolace')
    .sort((a, b) => b.thickness - a.thickness)[0];
  const core = layers.find((l) => l.function === 'core')?.materialId ?? '';
  return own?.materialId ?? basicMaterial(model, 'Minerální vata', 'mineral-wool') ?? core;
}

/** Výplň jako vrstva v tloušťce nosné vrstvy `core`. */
export const plateFillSpan = (model: Model, wall: Wall, core: LayerSpan): LayerSpan => ({
  ...core,
  layer: { ...core.layer, function: 'insulation', materialId: plateFillMaterial(model, wall) },
});

/** Hranoly výplně v nosných vrstvách geometrie `g`; zeď bez pozednice nic. */
export function plateFillLayers(
  model: Model,
  wall: Wall,
  g: WallGeometry,
  bottom: number,
  flatTop: number,
): { readonly layer: number; readonly span: LayerSpan; readonly prisms: Prism[] }[] {
  const zone = plateZone(model, wall);
  if (!zone) return [];
  return g.layers.flatMap(({ span, polygons }, layer) => {
    if (span.layer.function !== 'core') return [];
    if (!polygons.some((p) => polygonsArea(clipRect(planePolygon(p), zone.core)) > 1)) return [];
    const prisms = fillWithoutOpenings(model, wall, plateFillPrisms(model, wall, polygons, bottom, flatTop));
    return prisms.length ? [{ layer, span: plateFillSpan(model, wall, span), prisms }] : [];
  });
}
