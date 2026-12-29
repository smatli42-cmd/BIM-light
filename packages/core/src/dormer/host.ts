// Hlavní střecha pod bodem půdorysu pro nástroj Vikýř: rovina s okapem, ve které bod leží (střechy
// podlaží pohledu mají přednost; střecha vikýře hostitelem jiného vikýře není).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { allRoofs, stayingFirst } from '../roof/queries.ts';
import { insidePoly } from '../roof-frame/spec.ts';

export function dormerHostAt(model: Model, p: Vec2, storeyId?: Id): Id | null {
  const roofs = allRoofs(model)
    .filter((r) => r.variant.kind === 'main' && !r.generator)
    .sort((a, b) => Number(b.storeyId === storeyId) - Number(a.storeyId === storeyId));
  for (const r of stayingFirst(roofs)) {
    const g = roofGeometry(model, r);
    if (g.planes.some((q) => insidePoly(p, q.polygon) && !g.edges[q.edge]?.gable)) return r.id;
  }
  return null;
}
