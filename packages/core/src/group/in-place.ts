// Celé skupiny otočené / zrcadlené na místě (pravidla-interakce: Skupiny prvků 4): prvky se zobrazí shodností
// (id zůstanou) a umístění instance i vnořených skupin se změní o tutéž shodnost – propojené instance stojí
// (přenos obsahu je přeskočí, protože se změnilo umístění, ne obsah).
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { transformSelection } from '../transform/shape-registry.ts';
import { selectionOf } from './copy.ts';
import { leafMembers, nestedGroups } from './members.ts';
import { placed, type Similarity } from './placement.ts';
import type { Group } from './types.ts';

/** Nová umístění skupin (i vnořených) po shodnosti. */
export function placeGroups(m: Model, groupIds: readonly Id[], t: Similarity): Model {
  const ids = new Set(groupIds.flatMap((g) => [g, ...nestedGroups(m, g)]));
  const groups: Record<Id, Group> = { ...m.groups };
  for (const id of ids) {
    const g = m.groups[id];
    if (g) groups[id] = { ...g, placement: placed(t, g.placement) };
  }
  return { ...m, groups };
}

export function transformGroupsInPlace(
  model: Model,
  groupIds: readonly Id[],
  t: Similarity,
  ctx: CommandContext,
): Model {
  const members = [...new Set(groupIds.flatMap((g) => leafMembers(model, g)))];
  const m = members.length ? transformSelection(model, selectionOf(model, members), t, ctx) : model;
  return placeGroups(m, groupIds, t);
}
