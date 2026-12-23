// Kopie výběru se skupinami (selection.copy / copyArray, pravidla-interakce: Skupiny prvků 4, 5): celá
// vybraná skupina se zkopíruje jako nová instance – Propojená (stejný typ) nebo Samostatná (nový typ V1-2).
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CopyMaps } from '../transform/types.ts';
import { rebuildMembers, withAssemblyCopies, withCopiedExcluded } from './copy.ts';
import { groupOf, leafMembers } from './members.ts';
import { placed, type Similarity } from './placement.ts';
import type { Group, GroupType } from './types.ts';

export type GroupCopyMode = 'linked' | 'independent';

/** Nejvyšší skupiny, jejichž všichni členové jsou ve výběru. */
export function wholeGroups(m: Model, selected: ReadonlySet<Id>): Group[] {
  return Object.values(m.groups).filter(
    (g) => !groupOf(m, g.id) && leafMembers(m, g.id).every((id) => selected.has(id)),
  );
}

function nextName(types: Readonly<Record<Id, GroupType>>, name: string): string {
  const base = name.replace(/-\d+$/, '');
  const used = new Set(Object.values(types).map((t) => t.name));
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Po kopii výběru: pro každou celou skupinu a každou shodnost nová instance skupiny z kopií jejích prvků. */
export function regroupCopies(
  before: Model,
  after: Model,
  selected: readonly Id[],
  ts: readonly Similarity[],
  maps: CopyMaps,
  mode: GroupCopyMode,
  ctx: CommandContext,
): Model {
  const whole = wholeGroups(before, new Set(selected));
  if (!whole.length) return after;
  const groups: Record<Id, Group> = { ...after.groups };
  const types: Record<Id, GroupType> = { ...after.groupTypes };
  ts.forEach((t, i) => {
    const map = withAssemblyCopies(before, after, maps[i] ?? new Map<Id, Id>());
    for (const g of whole) {
      const nested: Group[] = [];
      const memberIds = rebuildMembers(before, g, map, t, ctx, nested);
      if (!memberIds.length) continue;
      const own = before.groupTypes[g.typeId];
      const type =
        mode === 'independent' ? { id: ctx.newId(), name: nextName(types, own?.name ?? 'Skupina') } : null;
      if (type) types[type.id] = type;
      const copy: Group = {
        ...withCopiedExcluded(g, map),
        id: ctx.newId(),
        typeId: type?.id ?? g.typeId,
        placement: placed(t, g.placement),
        memberIds,
      };
      for (const x of [...nested, copy]) groups[x.id] = x;
    }
  });
  return { ...after, groups, groupTypes: types };
}
