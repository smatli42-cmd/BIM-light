// Vybraná hrana vybrané desky (kontrola-menu 3): klik těsně u hrany v půdorysu nebo výběr v info boxu. Info box
// ukáže čáru stěny a odsazení té hrany. Stav rozhraní mimo model, jeden na session (jako hrana střechy).
import { findSlab, type Id } from '@bim-light/core';
import type { Session } from './session.ts';

const picked = new WeakMap<Session, { readonly slabId: Id; readonly edge: number }>();

export function setSlabEdge(s: Session, slabId: Id, edge: number | null) {
  if (edge === null) picked.delete(s);
  else picked.set(s, { slabId, edge });
  s.changed();
}

/** Vybraná hrana desky; jen když je vybraná jediná deska a hranu ještě má. */
export function slabEdgeOf(s: Session, slabId: Id): number | null {
  const p = picked.get(s);
  if (p?.slabId !== slabId || s.selection.singleSlab !== slabId) return null;
  const slab = findSlab(s.model, slabId);
  return slab && !slab.link && slab.edges?.[p.edge] ? p.edge : null;
}
