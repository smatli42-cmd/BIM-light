// Příkazy: vyloučit prvek z instance skupiny a obnovit vyloučené (skupiny-rozbor 8, Revit Exclude /
// Restore Excluded Member / Restore All Excluded). Typ skupiny i ostatní instance prvek mají dál.
import type { Id } from '../../ids/index.ts';
import { leafMembers } from '../../group/members.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, IDS, putGroups } from './shared.ts';

const ofGroup = (excluded: readonly Id[] | undefined, ids: Iterable<Id>) => [
  ...new Set([...(excluded ?? []), ...ids]),
];

export const groupExclude = defineCommand<{ groupId: Id; memberIds: Id[] }>({
  name: 'group.exclude',
  label: 'Vyloučit ze skupiny',
  description:
    'Vyloučí prvky z jedné instance skupiny (Revit Exclude): prvek zůstane v typu i v ostatních instancích, ' +
    'v této se nekreslí, nevybírá, nepočítá do výkazů ani IFC. Vrátí ho group.restore.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, memberIds: IDS }, ['groupId', 'memberIds']),
  run(model, p) {
    const g = groupRec(model, p.groupId);
    const leaves = new Set(leafMembers(model, g.id));
    for (const id of p.memberIds) if (!leaves.has(id)) fail('invalid', `Prvek ${id} není v této skupině`);
    const excluded = ofGroup(g.excluded, p.memberIds);
    if (excluded.length >= leaves.size) fail('invalid', 'Vyloučit všechny prvky nejde (smažte skupinu)');
    return { model: putGroups(model, [{ ...g, excluded }]) };
  },
});

export const groupRestore = defineCommand<{ groupId: Id; memberIds?: Id[] }>({
  name: 'group.restore',
  label: 'Obnovit vyloučené',
  description: 'Vrátí vyloučené prvky instance skupiny (memberIds), bez memberIds všechny (Obnovit vše).',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, memberIds: { type: 'array', items: S.id } }, ['groupId']),
  run(model, p) {
    const g = groupRec(model, p.groupId);
    if (!g.excluded?.length) fail('invalid', 'Instance nemá vyloučené prvky');
    const back = new Set(p.memberIds ?? g.excluded);
    const left = g.excluded.filter((id) => !back.has(id));
    const { excluded: _e, ...rest } = g;
    return { model: putGroups(model, [left.length ? { ...g, excluded: left } : rest]) };
  },
});
