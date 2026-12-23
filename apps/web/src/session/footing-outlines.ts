// Obrysy pasů pro náhled nástroje Základy. Sloučení obrysů je drahé a náhled se kreslí při každém pohybu myši,
// proto se výsledek drží u modelu (neměnný) – hotové pasy u modelu projektu, chystané u modelu náhledu příkazu.
import {
  foundation,
  mergedOutline,
  type FootingSolved,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';

/** Vnější i vnitřní obrysy pasů (sloučené, bez dělicích čar). */
const outlines = (list: readonly FootingSolved[]): Vec2[][] =>
  mergedOutline(list.flatMap((f) => f.bodies)).flatMap((p) => [[...p.outer], ...p.holes.map((h) => [...h])]);

const own = new WeakMap<Model, Map<Id, Vec2[][]>>();
const planned = new WeakMap<Model, Vec2[][]>();

/** Obrysy základů, které na podlaží už stojí. */
export function ownOutlines(m: Model, storeyId: Id): Vec2[][] {
  const by = own.get(m) ?? new Map<Id, Vec2[][]>();
  own.set(m, by);
  const out = by.get(storeyId) ?? outlines(foundation(m).filter((f) => f.footing.storeyId === storeyId));
  by.set(storeyId, out);
  return out;
}

/** Pasy, které v náhledu příkazu `preview` proti projektu `m` přibyly. */
export const addedFootings = (m: Model, preview: Model): FootingSolved[] =>
  foundation(preview).filter((f) => !m.footings[f.footing.id]);

/** Jejich obrysy (náhled vychází vždy z jednoho projektu, stačí klíč podle něj). */
export function addedOutlines(m: Model, preview: Model): Vec2[][] {
  const out = planned.get(preview) ?? outlines(addedFootings(m, preview));
  planned.set(preview, out);
  return out;
}
