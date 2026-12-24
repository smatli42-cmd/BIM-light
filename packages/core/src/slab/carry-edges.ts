// Vazby hran desky, která jede (posun, otočení, zrcadlení, kopie) i se svými stěnami: vezme si je s sebou.
// Nové hledání dotykem by se chytilo i jiných stěn na téže čáře (čelo vikýře, atika nad stěnou – RD-74, RD-87).
import type { Id } from '../ids/index.ts';
import { edgeSegmentCount, mergeFree } from './edge-path.ts';
import type { Slab, SlabEdge } from './types.ts';

/** Vazba hrany na stěnách v novém místě; stěna, která nejede s deskou, vazbu hrany zruší. */
function carriedEdge(e: SlabEdge, wallOf: (id: Id) => Id | undefined, mirrored: boolean): SlabEdge[] {
  if (!e.link) return [e];
  const wallIds = e.link.wallIds.flatMap((id) => wallOf(id) ?? []);
  if (wallIds.length < e.link.wallIds.length) return Array.from({ length: e.segments ?? 1 }, () => ({}));
  // Směr stěny se zrcadlí s ní – deska pak leží na její druhé straně.
  const side = mirrored ? (e.link.side === 1 ? -1 : 1) : e.link.side;
  return [{ ...e, link: { ...e.link, wallIds, side } }];
}

/**
 * Deska `placed` (už na novém místě, hrany podle dotyku) s vazbami hran původní desky `s`; volné hrany si
 * nechají vazbu z dotyku. `wallOf` = stěna, která jede s deskou, v novém místě (kopie nebo ona sama).
 */
export function withCarriedEdges(
  s: Slab,
  placed: Slab,
  wallOf: (id: Id) => Id | undefined,
  mirrored = false,
): Slab {
  const edges = s.edges ?? [];
  const last = edges.at(-1);
  if (s.link || !last || edgeSegmentCount(edges) !== placed.outline.length) return placed;
  // Zrcadlený obrys začíná posledním bodem původního; je-li uvnitř oblouku, zůstane hledání dotykem.
  if (mirrored && (last.segments ?? 1) > 1) return placed;
  const order = mirrored ? [...edges.slice(0, -1).reverse(), last] : edges;
  const own = order.flatMap((e) => carriedEdge(e, wallOf, mirrored));
  return { ...placed, edges: mergeFree(own, placed.edges ?? []) };
}
