// Model fáze, ve které místnost stojí: nová místnost bez bouraných stěn, stávající a bouraná bez nových. Příčka,
// která v té fázi není, nesmí nechat výřez v omítce sousední stěny (zkušební stavby 2-8) – stejně jako v kresbě.
// Z modelu fáze se berou jen stěny, kterých se to týká; ostatní mají geometrii už spočítanou v celém modelu.
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { withoutWalls } from '../view/without-walls.ts';
import { allConnections, allWalls } from '../wall/queries.ts';

/** Model, ze kterého se bere geometrie stěny. */
export type ModelOfWall = (wallId: Id) => Model;

const cache = new WeakMap<Model, Map<Status, ModelOfWall>>();

/** Stěny s jiným napojením než v celém modelu a jejich sousedé ve společném uzlu. */
function affected(full: Model, phase: Model): Set<Id> {
  const [was, now] = [new Set(allConnections(full)), new Set(allConnections(phase))];
  const out = new Set<Id>();
  for (const c of [...was, ...now])
    if (!was.has(c) || !now.has(c)) out.add(c.relating.wallId).add(c.related.wallId);
  const near = new Set(out);
  for (const c of now) {
    if (out.has(c.relating.wallId)) near.add(c.related.wallId);
    if (out.has(c.related.wallId)) near.add(c.relating.wallId);
  }
  return near;
}

export function phaseModel(model: Model, status: Status): ModelOfWall {
  const gone: Status = status === 'new' ? 'demolished' : 'new';
  const m = cache.get(model) ?? new Map<Status, ModelOfWall>();
  cache.set(model, m);
  let out = m.get(gone);
  if (!out) {
    // Bez dělených stavů (všechny stěny stávající nebo všechny nové) kopie netřeba.
    const walls = allWalls(model);
    const hidden = new Set(walls.filter((w) => w.status === gone).map((w) => w.id));
    const phase = hidden.size && hidden.size < walls.length ? withoutWalls(model, hidden) : model;
    const near = phase === model ? hidden : affected(model, phase);
    out = (id) => (phase !== model && near.has(id) ? phase : model);
    m.set(gone, out);
  }
  return out;
}
