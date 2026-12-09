// Obnovení vazby odpojených hran (návrh deska-sleduje-stěny 3.2 bod 6, 3.3 „Obnovit vazbu“): znovu se zkusí
// dotyk jen u odpojených hran (celá deska), nebo u jedné hrany; navázané hrany se nemění. Odpojený oblouk je
// rozpadlý na úsečky – obnoví se celá řada, kterou dotyk zase spojí do jedné obloukové hrany.
import type { Model } from '../model/types.ts';
import { contactEdges, relinkByContact } from './contact-edges.ts';
import { edgeSegmentCount, edgeStarts } from './edge-path.ts';
import type { Slab, SlabEdge } from './types.ts';
import { mergeFree } from './wall-contact.ts';

const freed = ({ detached: _d, ...e }: SlabEdge): SlabEdge => e;

/** Hrana `edge` obnovená z dotyku `fresh`: nahradí všechny nenavázané hrany, které čerstvá hrana pokrývá. */
function restoreOne(edges: readonly SlabEdge[], fresh: readonly SlabEdge[], edge: number): SlabEdge[] {
  const starts = edgeStarts(edges);
  const at = starts[edge] as number;
  const freshStarts = edgeStarts(fresh);
  const i = freshStarts.filter((k) => k <= at).length - 1;
  const found = fresh[i];
  const from = freshStarts[i] as number;
  const to = from + (found?.segments ?? 1);
  const covered = edges.flatMap((_, j) => {
    const k = starts[j] as number;
    return k >= from && k < to ? [j] : [];
  });
  const first = covered[0];
  if (!found?.link || first === undefined || starts[first] !== from || covered.some((j) => edges[j]?.link))
    return edges.map((e, j) => (j === edge ? freed(e) : e));
  return [...edges.slice(0, first), found, ...edges.slice(first + covered.length)];
}

/** Deska s obnovenou vazbou hrany `edge`, bez ní všech odpojených hran. */
export function restoreEdges(model: Model, s: Slab, edge?: number): Slab {
  const edges = s.edges ?? [];
  if (edgeSegmentCount(edges) !== s.outline.length) return relinkByContact(model, s, []);
  const fresh = contactEdges(model, s, s.outline);
  const next = edge === undefined ? mergeFree(edges.map(freed), fresh) : restoreOne(edges, fresh, edge);
  return { ...s, edges: next };
}
