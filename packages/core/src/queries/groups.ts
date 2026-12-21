// Dotazy na skupiny prvků pro AI (pravidla-interakce: Skupiny prvků): seznam skupin s typem, propojením,
// umístěním a členy po druzích; ve které skupině je prvek.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { wholeKind } from '../furniture-assembly/whole-kind.ts';
import { memberRows } from '../group/member-labels.ts';
import { groupOf, idsByKind, instancesOf, leafMembers, memberKind, topGroupOf } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

function describe(m: Model, id: Id) {
  const g = m.groups[id] ?? fail('not-found', `Skupina ${id} neexistuje`);
  const instances = instancesOf(m, g.typeId).map((x) => x.id);
  return {
    id: g.id,
    name: m.groupTypes[g.typeId]?.name ?? '',
    typeId: g.typeId,
    storeyId: g.storeyId,
    linked: instances.length > 1,
    instanceIds: instances,
    placement: g.placement,
    parentId: groupOf(m, g.id),
    memberIds: g.memberIds,
    members: Object.fromEntries(Object.entries(idsByKind(m, g.memberIds)).filter(([, v]) => v.length)),
    assemblyIds: g.memberIds.filter((id) => m.furnitureAssemblies[id]),
    elementCount: leafMembers(m, g.id).length,
    excluded: g.excluded ?? [],
  };
}

export const groupList = defineQuery<{ storeyId?: Id; typeId?: Id }, unknown>({
  name: 'group.list',
  label: 'Skupiny',
  description:
    'Skupiny prvků: název (patří typu), typ, linked (typ má víc instancí = propojené), id všech instancí ' +
    'typu, umístění {x, y, z, rotationDeg, mirrored}, nadřazená skupina (parentId, vnořené skupiny), členové ' +
    '(memberIds a po druzích: wall, slab, roof, beam, stair, opening, room, dimension, group…), assemblyIds = ' +
    'sestavy nábytku, které jsou členem celé (kusy se nevypisují zvlášť), a počet prvků včetně vnořených a kusů sestav. Filtr storeyId, typeId.',
  group: 'Skupiny',
  params: S.object({ storeyId: S.id, typeId: S.id }, []),
  run: (m, p) =>
    Object.values(m.groups)
      .filter((g) => (!p.storeyId || g.storeyId === p.storeyId) && (!p.typeId || g.typeId === p.typeId))
      .map((g) => describe(m, g.id)),
});

export const groupOfQuery = defineQuery<{ id: Id }, unknown>({
  name: 'group.of',
  label: 'Skupina prvku',
  description:
    'Ve které skupině je prvek (stěna, deska, trám, otvor, kóta…): groupId = přímá skupina, topGroupId = ' +
    'nejvyšší (tu vybere klik), kind = druh prvku. Bez skupiny null.',
  group: 'Skupiny',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => {
    const kind = memberKind(m, p.id) ?? fail('not-found', `Prvek ${p.id} neexistuje`);
    return { id: p.id, kind, groupId: groupOf(m, p.id), topGroupId: topGroupOf(m, p.id) };
  },
});

export const groupMembersQuery = defineQuery<{ groupId: Id }, unknown>({
  name: 'group.members',
  label: 'Prvky skupiny',
  description:
    'Prvky skupiny (i vnořených) jako seznam v info boxu: id, kind, label (druh a označení, např. ' +
    '„Pracovní deska PD2“) a detail (rozměr, u desky spoje „v rohu“ / „do T“). Vybrat prvek ve skupině ' +
    'jde výběrem jeho id; přidat / odebrat člena group.setMembers.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id }, ['groupId']),
  run: (m, p) => {
    if (!m.groups[p.groupId]) fail('not-found', `Skupina ${p.groupId} neexistuje`);
    return memberRows(m, p.groupId);
  },
});

export const selectionWholeKindQuery = defineQuery<{ ids: Id[]; withinGroupId?: Id }, unknown>({
  name: 'selection.wholeKind',
  label: 'Co vytvoří Seskupit',
  description:
    'Co by Seskupit (Ctrl+G) z prvků ids vytvořilo: kind "assembly" (jen volný nábytek – skříně, stoly, volné a ' +
    'pracovní desky → assembly.create s memberIds; mark = označení nábytkové sestavy) nebo "group" (cokoli jiného ' +
    '→ group.create) a reason (proč). Pracovní deska přibere své skříňky. Aspoň jedna nábytková sestava ve výběru ' +
    '= "group": sestavy (assemblyIds) jdou do skupiny celé, volné skříně jako prvky. Sloučení sestav a přidání ' +
    'skříně jen v editoru nábytku (assembly.create se sestavami, assembly.addMember; kandidáti v assembly.list). ' +
    'Prvky jiné skupiny = "group" (vnořená). withinGroupId = skupina, ' +
    'uvnitř které se seskupuje (její prvky se berou jako volné). Nic nemění.',
  group: 'Skupiny',
  params: S.object(
    {
      ids: { type: 'array', items: S.id },
      withinGroupId: { ...S.id, description: 'skupina v režimu úprav' },
    },
    ['ids'],
  ),
  run: (m, p) => wholeKind(m, p.ids, p.withinGroupId),
});
