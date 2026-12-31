// Příkazy: přejmenovat, odpojit, upravit členy a smazat skupinu (pravidla-interakce: Skupiny prvků 2, 5, 6).
import type { Id } from '../../ids/index.ts';
import { groupOf, isMemberId, leafMembers, topGroupOf } from '../../group/members.ts';
import { pieceAssembly } from '../../furniture-assembly/members.ts';
import { deleteMembers } from '../../group/delete.ts';
import { outsideDims } from '../../group/dims.ts';
import { ownedByStairs, railingHosts, stairsAmong } from '../../group/stairs.ts';
import { assertRailingHosts } from './create.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assertFreeName, cleanName, groupRec, groupTypeOf, IDS, nextGroupName, putGroups } from './shared.ts';
import { withWorktops, worktopsOf } from '../../group/worktops.ts';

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
    const name = assertFreeName(
      model,
      cleanName(p.name) ?? fail('invalid', 'Název skupiny nesmí být prázdný'),
      type.id,
    );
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
    'změna přenese do všech instancí. Prvek z jiné skupiny přidat nejde (nejdřív ji zrušte). Kóta, která ' +
    'vede i na prvek mimo skupinu, ve skupině nezůstane.',
  group: 'Skupiny',
  params: S.object(
    { groupId: S.id, add: { type: 'array', items: S.id }, remove: { type: 'array', items: S.id } },
    ['groupId'],
  ),
  run(model, p) {
    const g = groupRec(model, p.groupId);
    // Kus sestavy se přidá i odebere celou sestavou (S2, kontrola rozdílu); sestava je ve skupině jednou.
    const unit = (id: Id) => (model.furnitureAssemblies[id] ? id : (pieceAssembly(model, id)?.id ?? id));
    const gone = new Set((p.remove ?? []).map(unit));
    const remove = new Set([...gone, ...worktopsOf(model, gone)]);
    // Deska přibude i tehdy, když přidaná skříňka doplní ty, které už ve skupině jsou (E4f / 3).
    const kept = g.memberIds.filter((id) => !remove.has(id));
    const wanted = withWorktops(model, [...kept, ...(p.add ?? [])]).map(unit);
    const add = [...new Set(wanted)].filter((id) => !kept.includes(id));
    for (const id of add) {
      if (!isMemberId(model, id)) fail('not-found', `Prvek ${id} neexistuje`);
      const owner = model.groups[id] ? groupOf(model, id) : topGroupOf(model, id);
      if (owner && owner !== g.id) fail('invalid', 'Prvek je v jiné skupině');
      if (id === g.id) fail('invalid', 'Skupina nemůže být sama v sobě');
    }
    // Zábradlí jen na schodišti a otvor, který schodiště vyřízlo, patří schodišti – samy členy nejsou.
    const owned = ownedByStairs(model, stairsAmong(model, [...kept, ...add]));
    const memberIds = [...kept, ...add.filter((id) => !owned.has(id))];
    assertRailingHosts(
      model,
      memberIds.filter((id) => !kept.includes(id) || !model.railings[id]),
    );
    // Kóta, která by po změně vedla i ven ze skupiny, ze skupiny vypadne (skupiny-rozbor chyba 3).
    const outside = new Set(outsideDims(model, memberIds));
    const inside = memberIds.filter((id) => !outside.has(id));
    if (!inside.length) fail('invalid', 'Skupina musí mít aspoň jeden prvek (zrušte ji)');
    // Zábradlí odchází se svým schodištěm nebo deskou (úklid skupin); řekne se to hned.
    const now = new Set(inside.flatMap((id) => (model.groups[id] ? leafMembers(model, id) : [id])));
    const left = inside.some((id) => railingHosts(model, id).some((h) => !now.has(h)));
    return {
      model: putGroups(model, [{ ...g, memberIds: inside }]),
      ...(left ? { notes: ['Zábradlí ze skupiny odešlo s prvkem, na kterém stojí.'] } : {}),
    };
  },
});

export const groupDelete = defineCommand<{ groupIds: Id[] }>({
  name: 'group.delete',
  label: 'Smazat skupinu',
  description: 'Smaže skupiny i se všemi jejich prvky (i ve vnořených skupinách) jedním krokem.',
  group: 'Skupiny',
  params: S.object({ groupIds: IDS }, ['groupIds']),
  run(model, p) {
    const ids = p.groupIds.flatMap((id) => (groupRec(model, id), leafMembers(model, id)));
    return { model: deleteMembers(model, ids) };
  },
});
