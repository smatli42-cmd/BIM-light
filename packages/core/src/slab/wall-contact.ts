// Dotyk od stěny (návrh deska-sleduje-stěny 3.2 bod 4 třetí odrážka): nová, posunutá nebo prodloužená stěna
// naváže VOLNOU hranu desky, které se dotkla. Navázaná hrana zůstane, odpojená (zámek, základ 16) se znovu
// nenaváže. Tvar desky se nemění – hrana už na čáře stěny leží, vazba se jen uloží.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { contactEdges } from './contact-edges.ts';
import { detachedSegments, edgeSegmentCount, isFree, mergeFree } from './edge-path.ts';
import type { Slab, SlabEdge } from './types.ts';

/** Stěny, které příkaz přidal nebo změnil. */
export function changedWalls(before: Model, after: Model): Set<Id> {
  const out = new Set<Id>();
  for (const [id, el] of Object.entries(after.elements))
    if (el.category === 'wall' && before.elements[id] !== el) out.add(id);
  return out;
}

/** Deska s volnými hranami navázanými na změněné stěny `walls`; `linked` = kolik hran přibylo. */
export function linkFromWalls(after: Model, s: Slab, walls: ReadonlySet<Id>): { slab: Slab; linked: number } {
  const edges = s.edges ?? [];
  if (s.link || !walls.size || !edges.some(isFree) || edgeSegmentCount(edges) !== s.outline.length)
    return { slab: s, linked: 0 };
  const fresh = contactEdges(after, s, s.outline, detachedSegments(s), walls);
  const merged = mergeFree(edges, fresh);
  const count = (xs: readonly SlabEdge[]) => xs.filter((e) => e.link).length;
  const linked = count(merged) - count(edges);
  return linked > 0 ? { slab: { ...s, edges: merged }, linked } : { slab: s, linked: 0 };
}
