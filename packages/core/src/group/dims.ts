// Kóty ve skupině (skupiny-rozbor chyba 3): kóta patří do skupiny, jen když kótuje výhradně prvky skupiny
// (stěny, jejich otvory, desky…) – jinak by kopie skupiny kótu tiše ztratila. Revit kóty do modelové skupiny
// nebere vůbec; my je bereme (kóty patří podlaží, základ 28), ale jen „uvnitř“ skupiny.
import { isOutlineRef, type DimRef, type Dimension } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { leafMembers } from './members.ts';

const refIds = (r: DimRef): Id[] => (isOutlineRef(r) ? [r.ownerId] : [r.wallId]);

/** Prvky (konstrukce), na které kóta odkazuje. */
export function dimTargets(d: Dimension): Id[] {
  if (d.kind === 'angular') return [...d.wallIds];
  if (d.kind === 'length') return refIds(d.ref);
  return [...refIds(d.refs[0]), ...refIds(d.refs[1]), ...(d.arc ? [d.arc.wallId] : [])];
}

/** Členové (i ve vnořených skupinách), na které smí kóta odkazovat. */
function memberSet(m: Model, ids: readonly Id[]): Set<Id> {
  return new Set(ids.flatMap((id) => (m.groups[id] ? leafMembers(m, id) : [id])));
}

/** Kóty z `ids`, které odkazují i na prvek mimo `ids` (do skupiny nepatří). */
export function outsideDims(m: Model, ids: readonly Id[]): Id[] {
  const set = memberSet(m, ids);
  return ids.filter((id) => {
    const d = m.dimensions[id];
    return d && dimTargets(d).some((t) => !set.has(t));
  });
}
