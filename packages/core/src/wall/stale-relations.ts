// Vztahy stěn, které po změně dráhy už neplatí (základ 24: napojení je uložený vztah, musí odpovídat geometrii).
import { endPoint, paramOf, pathIntersections } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { removeRelations } from '../model/update.ts';
import { connectionsOf, findWall, sidesFor, typeToEnd } from './queries.ts';
import type { Wall } from './types.ts';

/** Konec cizí stěny mimo dráhu stěny, kříž bez průsečíku. */
export function staleRelations(m: Model, w: Wall): Id[] {
  const out: Id[] = [];
  for (const c of connectionsOf(m, w.id)) {
    const { own, other } = sidesFor(c, w.id);
    if (own.at !== 'ATPATH') continue;
    const o = findWall(m, other.wallId);
    if (!o) continue;
    const oe = typeToEnd(other.at);
    if (oe) {
      const t = paramOf(w.path, endPoint(o.path, oe));
      if (t < -1e-3 || t > 1 + 1e-3) out.push(c.id);
    } else if (!pathIntersections(w.path, o.path, 1).length) out.push(c.id);
  }
  return out;
}

/** Model bez vztahů, které změna dráhy stěny `id` zneplatnila (příčka za novým koncem stěny). */
export const withoutStale = (m: Model, id: Id): Model => {
  const w = findWall(m, id);
  const ids = w ? staleRelations(m, w) : [];
  return ids.length ? removeRelations(m, ids) : m;
};
