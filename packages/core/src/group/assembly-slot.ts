// Sestava ve skupině (S2, navrh-skupina-sestava 3.5): když se sestava ve skupině založí, sloučí nebo rozpustí,
// skupina drží dál stejné prvky – jen místo kusů má sestavu, nebo místo sestavy její kusy (Rozhodl Code S2 3, 6).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { assemblyContent, groupOf } from './members.ts';

/** V přímé skupině `groupId` nahradí členy `gone` prvky `into` (na místě prvního nahrazeného, jinak na konec). */
export function swapMembers(m: Model, groupId: Id | null, gone: ReadonlySet<Id>, into: readonly Id[]): Model {
  const g = groupId ? m.groups[groupId] : undefined;
  if (!g) return m;
  const out: Id[] = [];
  let put = false;
  for (const id of g.memberIds) {
    if (!gone.has(id)) out.push(id);
    else if (!put) {
      out.push(...into);
      put = true;
    }
  }
  if (!put) out.push(...into);
  return { ...m, groups: { ...m.groups, [g.id]: { ...g, memberIds: [...new Set(out)] } } };
}

/** Desky sestavy (ty, jejichž skříňky jsou všechny jejími členy). */
export const assemblyWorktops = (m: Model, assemblyId: Id): Id[] =>
  assemblyContent(m, assemblyId).filter((id) => m.worktops[id]);

/**
 * Po změně členů sestavy ve skupině: kusy a desky, které ze sestavy vypadly, zůstanou přímo ve skupině; zaniklá
 * sestava se ve skupině nahradí svými kusy. `before` = model před změnou.
 */
export function keepInGroup(before: Model, after: Model, assemblyId: Id): Model {
  const parent = groupOf(before, assemblyId);
  if (!parent) return after;
  const was = assemblyContent(before, assemblyId);
  const now = new Set(assemblyContent(after, assemblyId));
  const left = was.filter((id) => !now.has(id) && (after.cabinets[id] || after.worktops[id]));
  const gone = after.furnitureAssemblies[assemblyId] ? new Set<Id>() : new Set([assemblyId]);
  return left.length || gone.size ? swapMembers(after, parent, gone, left) : after;
}
