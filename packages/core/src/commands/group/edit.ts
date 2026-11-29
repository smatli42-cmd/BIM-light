// Příkazy: přejmenovat, odpojit, upravit členy a smazat skupinu (pravidla-interakce: Skupiny prvků 2, 5, 6).
import type { Id } from '../../ids/index.ts';
import { groupOf, idsByKind, leafMembers, memberKind, topGroupOf } from '../../group/members.ts';
import { selectionDelete } from '../edit/delete.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cleanName, groupRec, groupTypeOf, IDS, nextGroupName, putGroups } from './shared.ts';

export const groupRename = defineCommand<{ groupId: Id; name: string }>({
  name: 'group.rename',
  label: 'Přejmenovat skupinu',
  description: 'Přejmenuje skupinu; název patří typu skupiny, změní se u všech propojených instancí.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, name: { type: 'string', description: 'nový název' } }, [
    'groupId',
    'name',
  ]),
  run(model, p) {
    const type = groupTypeOf(model, groupRec(model, p.groupId));
    const name = cleanName(p.name) ?? fail('invalid', 'Název skupiny nesmí být prázdný');
    return { model: putGroups(model, [], [{ ...type, name }]) };
  },
});

export const groupDetach = defineCommand<{ groupId: Id }>({
  name: 'group.detach',
  label: 'Odpojit skupinu',
  description:
    'Udělá z propojené instance samostatnou skupinu (nový typ s pořadovým číslem v názvu, např. V1-2); ' +
    'další změny se už do ostatních instancí nepřenesou. Vrací id nového typu.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id }, ['groupId']),
  run(model, p, ctx) {
    const g = groupRec(model, p.groupId);
    const type = { id: ctx.newId(), name: nextGroupName(model, groupTypeOf(model, g).name) };
    return { model: putGroups(model, [{ ...g, typeId: type.id }], [type]), created: [type.id] };
  },
});

export const groupSetMembers = defineCommand<{ groupId: Id; add?: Id[]; remove?: Id[] }>({
  name: 'group.setMembers',
  label: 'Upravit skupinu',
  description:
    'Přidá (add) nebo odebere (remove) prvky ve skupině (režim Upravit skupinu). U propojené skupiny se ' +
    'změna přenese do všech instancí. Prvek z jiné skupiny přidat nejde (nejdřív ji zrušte).',
  group: 'Skupiny',
  params: S.object(
    { groupId: S.id, add: { type: 'array', items: S.id }, remove: { type: 'array', items: S.id } },
    ['groupId'],
  ),
  run(model, p) {
    const g = groupRec(model, p.groupId);
    const add = p.add ?? [];
    const remove = new Set(p.remove ?? []);
    for (const id of add) {
      if (!memberKind(model, id)) fail('not-found', `Prvek ${id} neexistuje`);
      const owner = model.groups[id] ? groupOf(model, id) : topGroupOf(model, id);
      if (owner && owner !== g.id) fail('invalid', 'Prvek je v jiné skupině');
      if (id === g.id) fail('invalid', 'Skupina nemůže být sama v sobě');
    }
    const memberIds = [
      ...g.memberIds.filter((id) => !remove.has(id)),
      ...add.filter((id) => !g.memberIds.includes(id)),
    ];
    if (!memberIds.length) fail('invalid', 'Skupina musí mít aspoň jeden prvek (zrušte ji)');
    return { model: putGroups(model, [{ ...g, memberIds }]) };
  },
});

export const groupDelete = defineCommand<{ groupIds: Id[] }>({
  name: 'group.delete',
  label: 'Smazat skupinu',
  description: 'Smaže skupiny i se všemi jejich prvky (i ve vnořených skupinách) jedním krokem.',
  group: 'Skupiny',
  params: S.object({ groupIds: IDS }, ['groupIds']),
  run(model, p, ctx) {
    const ids = p.groupIds.flatMap((id) => (groupRec(model, id), leafMembers(model, id)));
    const k = idsByKind(model, ids);
    const r = selectionDelete.run(
      model,
      {
        wallIds: k.wall,
        slabIds: k.slab,
        roofIds: k.roof,
        beamIds: k.beam,
        openingIds: k.opening,
        slabOpeningIds: k.slabOpening,
        roomIds: k.room,
        dimensionIds: k.dimension,
        levelDimIds: k.levelDim,
      },
      ctx,
    );
    return r;
  },
});
