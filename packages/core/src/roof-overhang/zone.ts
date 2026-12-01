// Zóna přesahu pro popis skladby (pokyn uživatele 2026-12-01): bod roviny za hranicí přesahu má jen vrstvy,
// které do přesahu pokračují (výchozí nad krokvemi). Vrací index první takové vrstvy odspodu.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { insideEdge, layerOverhang, overhangEdges, overhangOffset } from './clips.ts';

/** První vrstva v přesahu v bodě q roviny `plane`; 0 = bod je nad stavbou (celá skladba). */
export function overhangLayerStart(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  plane: number,
  q: Vec2,
): number {
  if (roof.joinRoof) return 0;
  const layers = roofLayers(model, roof);
  const offset = overhangOffset(model, roof);
  const { eave, gable } = overhangEdges(geo, plane);
  const out = [...eave, ...gable].some((i) => {
    const e = geo.edges[i];
    if (!e) return false;
    const h = insideEdge(e, offset);
    return h.n.x * q.x + h.n.y * q.y < h.k - 0.5;
  });
  if (!out) return 0;
  const first = layers.findIndex((_, i) => layerOverhang(layers, i) === 'continue');
  return first < 0 ? 0 : first;
}
