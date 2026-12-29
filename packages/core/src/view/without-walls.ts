// Kopie modelu bez stěn, které v dané fázi nebo pohledu nejsou: zmizí i jejich napojení a osiřelé konce se napojí
// na zobrazené (rejoin.ts). Společné pro kresbu (visible-walls.ts) a obrys místnosti (room/phase-model.ts).
import type { Id } from '../ids/index.ts';
import { withParts } from '../memo/model-parts.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { allConnections } from '../wall/queries.ts';
import { rejoinOrphans } from './rejoin.ts';

export function withoutWalls(model: Model, hidden: ReadonlySet<Id>): Model {
  if (!hidden.size) return model;
  const removed = allConnections(model).filter(
    (r) => hidden.has(r.relating.wallId) || hidden.has(r.related.wallId),
  );
  const rest = withParts(model, {
    elements: omitIds(model.elements, hidden),
    relations: omitIds(
      model.relations,
      removed.map((r) => r.id),
    ),
  });
  return rejoinOrphans(model, rest, removed, hidden);
}
