// Dotyk od stěny (návrh deska-sleduje-stěny 3.2 bod 4 třetí odrážka): nová, posunutá nebo prodloužená stěna
// naváže VOLNOU hranu desky, které se dotkla. Navázaná hrana zůstane, odpojená (zámek, základ 16) se znovu
// nenaváže. Tvar desky se nemění – hrana už na čáře stěny leží, vazba se jen uloží.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { contactEdges } from './contact-edges.ts';
import { detachedSegments, edgeSegmentCount, edgeStarts } from './edge-path.ts';
import type { Slab, SlabEdge } from './types.ts';

/** Stěny, které příkaz přidal nebo změnil. */
export function changedWalls(before: Model, after: Model): Set<Id> {
  const out = new Set<Id>();
  for (const [id, el] of Object.entries(after.elements))
    if (el.category === 'wall' && before.elements[id] !== el) out.add(id);
  return out;
}

const isFree = (e: SlabEdge) => !e.link && !e.detached;

/** Hrany `edges` s volnými hranami nahrazenými hranami z dotyku `fresh` (navázané a odpojené zůstanou). */
export function mergeFree(edges: readonly SlabEdge[], fresh: readonly SlabEdge[]): SlabEdge[] {
  const starts = edgeStarts(fresh);
  const byStart = new Map(starts.map((k, i) => [k, fresh[i] as SlabEdge]));
  const out: SlabEdge[] = [];
  let k = 0;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i] as SlabEdge;
    const f = byStart.get(k);
    const m = f?.segments ?? 1;
    const cover = edges.slice(i, i + m);
    if (isFree(e) && f?.link && cover.length === m && cover.every((c) => isFree(c) && !c.segments)) {
      out.push(f);
      i += m - 1;
      k += m;
    } else {
      out.push(e);
      k += e.segments ?? 1;
    }
  }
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
