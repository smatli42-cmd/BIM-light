// Příkazy sestavy nábytku (A5, navrh-atyp-nabytek-2 3.11 a kap. 5): vytvoření z vybraných atypů, přidání
// a vyjmutí člena, název, rozpuštění. Poloha sestavy = poloha členů (posun a otočení přes selection.*).
import { withMemberMarks } from '../../furniture-assembly/follow.ts';
import type { FurnitureAssembly } from '../../furniture-assembly/types.ts';
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { extendCovers } from './shared-part.ts';
import { assemblyOf, checkedMembers, freeMarks, GROUP, MEMBER_IDS, putAssembly } from './shared.ts';

const NAME = { type: 'string', description: 'název sestavy (Kuchyňská linka, Pracovní místo)' } as const;

/** Vyjme členy; ze společných dílů vypadnou také (deska se zkrátí, bez skříněk zanikne). */
function withoutMembers(m: Model, a: FurnitureAssembly, ids: readonly Id[]): Model {
  const rest = a.memberIds.filter((id) => !ids.includes(id));
  const worktops = Object.fromEntries(
    Object.values(m.worktops).flatMap((w) => {
      if (w.assemblyId !== a.id) return [[w.id, w]];
      const cabinetIds = w.cabinetIds.filter((id) => !ids.includes(id));
      return cabinetIds.length && rest.length ? [[w.id, { ...w, cabinetIds }]] : [];
    }),
  );
  const others = Object.entries(m.furnitureAssemblies).filter(([id]) => id !== a.id);
  const assemblies = Object.fromEntries(
    rest.length ? [...others, [a.id, { ...a, memberIds: rest }]] : others,
  );
  return withMemberMarks(freeMarks({ ...m, worktops, furnitureAssemblies: assemblies }, ids));
}

export const assemblyCreate = defineCommand<{ memberIds: Id[]; name?: string }>({
  name: 'assembly.create',
  label: 'Vytvořit sestavu',
  description:
    'Nábytek: z vybraných atypů memberIds (skříně, stoly, paravany) udělá sestavu (kuchyňská linka, pracovní ' +
    'místo). Sestava dostane označení z řady atypů (A10), členové podřízená A10.1, A10.2… (zleva doprava, ' +
    'spodní řada dřív). Sestava se posouvá a otáčí celá (selection.move/transform s memberIds). Vrací id sestavy.',
  group: GROUP,
  examples: [{ memberIds: ['CABINET_1', 'CABINET_2'], name: 'Kuchyňská linka' }],
  params: S.object({ memberIds: MEMBER_IDS, name: NAME }, ['memberIds']),
  run(model, p, ctx) {
    const { ids, storeyId } = checkedMembers(model, p.memberIds);
    const a: FurnitureAssembly = {
      id: ctx.newId(),
      ifcClass: 'IfcElementAssembly',
      category: 'furniture',
      discipline: 'architecture',
      status: 'new',
      variant: ctx.variant,
      storeyId,
      mark: nextFurnitureMark(model, 'cabinet'),
      name: p.name?.trim() || 'Sestava',
      memberIds: ids,
    };
    return { model: withMemberMarks(putAssembly(model, a)), created: [a.id] };
  },
});

export const assemblyAddMember = defineCommand<{ assemblyId: Id; memberIds: Id[] }>({
  name: 'assembly.addMember',
  label: 'Přidat do sestavy',
  description:
    'Přidá atypy memberIds do sestavy assemblyId; označení členů se přečíslují podle polohy. Krycí deska se ' +
    'prodlouží přes přidané skříně se stejnou horní hranou.',
  group: GROUP,
  params: S.object({ assemblyId: S.id, memberIds: MEMBER_IDS }, ['assemblyId', 'memberIds']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    const { ids } = checkedMembers(model, p.memberIds, a.storeyId);
    const m = putAssembly(model, { ...a, memberIds: [...a.memberIds, ...ids] });
    return { model: withMemberMarks(extendCovers(m, a.id, ids)) };
  },
});

export const assemblyRemoveMember = defineCommand<{ assemblyId: Id; memberIds: Id[] }>({
  name: 'assembly.removeMember',
  label: 'Vyjmout ze sestavy',
  description:
    'Vyjme atypy memberIds ze sestavy assemblyId (zůstanou stát, dostanou vlastní volné označení A12…). ' +
    'Společné díly se zkrátí; sestava bez členů zanikne.',
  group: GROUP,
  params: S.object({ assemblyId: S.id, memberIds: MEMBER_IDS }, ['assemblyId', 'memberIds']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    const bad = p.memberIds.find((id) => !a.memberIds.includes(id));
    if (bad) fail('invalid-params', `memberIds: ${bad} není členem sestavy ${a.mark}`);
    return { model: withoutMembers(model, a, p.memberIds) };
  },
});

export const assemblySetName = defineCommand<{ assemblyId: Id; name: string }>({
  name: 'assembly.setName',
  label: 'Název sestavy',
  description: 'Přejmenuje sestavu assemblyId (název je nadpis ve výpisu a na výkresu atypu).',
  group: GROUP,
  params: S.object({ assemblyId: S.id, name: NAME }, ['assemblyId', 'name']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    const name = p.name.trim();
    if (!name) fail('invalid-params', 'name: název nesmí být prázdný');
    return { model: putAssembly(model, { ...a, name }) };
  },
});

export const assemblyDissolve = defineCommand<{ assemblyId: Id }>({
  name: 'assembly.dissolve',
  label: 'Rozpustit sestavu',
  description:
    'Zruší sestavu assemblyId: členové zůstanou jako samostatné atypy s vlastním označením, společné díly ' +
    'se smažou (Revit Disassemble).',
  group: GROUP,
  params: S.object({ assemblyId: S.id }, ['assemblyId']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    return { model: withoutMembers(model, a, a.memberIds) };
  },
});
