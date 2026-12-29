// Příkazy sestavy nábytku (A5, navrh-atyp-nabytek-2 3.11 a kap. 5): vytvoření z vybraných atypů, přidání
// a vyjmutí člena, název, rozpuštění. Poloha sestavy = poloha členů (posun a otočení přes selection.*).
import { alignBareCorpus } from '../../furniture-assembly/align-corpus.ts';
import { withMemberMarks } from '../../furniture-assembly/follow.ts';
import type { FurnitureAssembly } from '../../furniture-assembly/types.ts';
import { itemsOnTop } from '../../furniture-assembly/deck-items.ts';
import { nextFurnitureMark } from '../../furniture/marks.ts';
import { groupOf } from '../../group/members.ts';
import { absorbInGroup, commonGroup, mergeInto, unitsOf } from './merge.ts';
import { keepInGroup } from '../../group/assembly-slot.ts';
import type { Id } from '../../ids/index.ts';
import { mapMount } from '../../item/host-id.ts';
import { faceOf } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';
import { withCabinets } from '../../worktop/transform.ts';
import { S } from '../schema.ts';
import { nextWorktopMark } from '../worktop/shared.ts';
import { defineCommand, fail } from '../types.ts';
import { assemblyOf, checkedMembers, freeMarks, GROUP, MEMBER_IDS, putAssembly } from './shared.ts';

const NAME = { type: 'string', description: 'název sestavy (Kuchyňská linka, Pracovní místo)' } as const;

/**
 * Pracovní deska nad kusy, které ze sestavy odcházejí, se rozdělí: deska sestavy zůstane nad zbylými, vyjmuté kusy
 * dostanou vlastní se stejným nastavením i s věcmi, které nad nimi leží. Deska jen nad vyjmutými kusy jde s nimi celá.
 */
function withSplitDecks(m: Model, ids: readonly Id[], newId: () => Id, notes: string[]): Model {
  const worktops = { ...m.worktops };
  const items = { ...m.items };
  for (const w of Object.values(m.worktops ?? {})) {
    const out = w.cabinetIds.filter((id) => ids.includes(id));
    if (!out.length || out.length === w.cabinetIds.length) continue;
    const own = { ...withCabinets(m, w, out), id: newId(), mark: nextWorktopMark({ ...m, worktops }) };
    worktops[w.id] = withCabinets(
      m,
      w,
      w.cabinetIds.filter((id) => !out.includes(id)),
    );
    worktops[own.id] = own;
    for (const it of itemsOnTop(m, w)) {
      const host = faceOf(it)?.host;
      if (!it.mount || !host || !('worktop' in host) || !host.cabinet || !out.includes(host.cabinet))
        continue;
      items[it.id] = { ...it, mount: mapMount(it.mount, (id) => (id === w.id ? own.id : id)) };
    }
    notes.push(`Pracovní deska ${w.mark} se rozdělila: nad vyjmutými kusy je teď ${own.mark}.`);
  }
  return notes.length ? { ...m, worktops, items } : m;
}

/** Vyjme členy; společné díly se přepočtou z ostatních (zkrátí se), sestava bez členů zanikne i s nimi. */
function withoutMembers(m: Model, a: FurnitureAssembly, ids: readonly Id[]): Model {
  const rest = a.memberIds.filter((id) => !ids.includes(id));
  const cabinets = rest.length
    ? m.cabinets
    : Object.fromEntries(Object.entries(m.cabinets).filter(([, c]) => c.shared?.assemblyId !== a.id));
  const others = Object.entries(m.furnitureAssemblies).filter(([id]) => id !== a.id);
  const assemblies = Object.fromEntries(
    rest.length ? [...others, [a.id, { ...a, memberIds: rest }]] : others,
  );
  return withMemberMarks(freeMarks({ ...m, cabinets, furnitureAssemblies: assemblies }, ids));
}

export const assemblyCreate = defineCommand<{ memberIds: Id[]; name?: string }>({
  name: 'assembly.create',
  label: 'Vytvořit sestavu',
  description:
    'Nábytek: z vybraných atypů memberIds (skříně, stoly, paravany) udělá sestavu (kuchyňská linka, pracovní ' +
    'místo). Sestava dostane označení z řady atypů (A10), členové podřízená A10.1, A10.2… (zleva doprava, ' +
    'spodní řada dřív). Sestava se posouvá a otáčí celá (selection.move/transform s memberIds). Vrací id sestavy. ' +
    'memberIds může obsahovat sestavy nebo jejich kusy: víc sestav se sloučí do první (zůstane její označení, ' +
    'členové se přečíslují, volné kusy přibudou). Kusy ve skupině: sestava je nahradí ve stejné skupině; kusy ' +
    'z různých skupin ani skupina v sestavě nejdou (selection.wholeKind). Skříň bez čel, stojící v rovině ' +
    'sousedů s čely, se zarovná korpusem s jejich korpusy (kratší o tloušťku čela, záda zůstanou).',
  group: GROUP,
  examples: [{ memberIds: ['CABINET_1', 'CABINET_2'], name: 'Kuchyňská linka' }],
  params: S.object({ memberIds: MEMBER_IDS, name: NAME }, ['memberIds']),
  run(model, p, ctx) {
    const { owners, loose } = unitsOf(model, p.memberIds);
    const [target, ...others] = owners;
    if (target && !others.length && !loose.length)
      fail('invalid', `Vybrané kusy už jsou sestava ${target.mark} – nová sestava z nich nevznikne`);
    if (target) {
      const note = others.length
        ? [`Sestavy ${owners.map((a) => a.mark).join(', ')} sloučeny do ${target.mark}`]
        : [];
      return { model: mergeInto(model, target, others, loose, p.name), created: [target.id], notes: note };
    }
    const parent = commonGroup(model, loose);
    const { ids, storeyId } = checkedMembers(model, loose);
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
    const m = withMemberMarks(alignBareCorpus(putAssembly(model, a), ids, ids));
    return { model: absorbInGroup(m, parent, a.id, ids), created: [a.id] };
  },
});

export const assemblyAddMember = defineCommand<{ assemblyId: Id; memberIds: Id[] }>({
  name: 'assembly.addMember',
  label: 'Přidat do sestavy',
  description:
    'Přidá atypy memberIds do sestavy assemblyId; označení členů se přečíslují podle polohy. Společné díly ' +
    'řady bez pevného konce (from / to) se prodlouží přes přidané kusy.',
  group: GROUP,
  params: S.object({ assemblyId: S.id, memberIds: MEMBER_IDS }, ['assemblyId', 'memberIds']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    const { ids } = checkedMembers(model, p.memberIds, a.storeyId);
    // Volný kus (mimo skupiny) přibude do skupiny sestavy; kus z jiné skupiny se odmítne (kontrola S2).
    const parent = commonGroup(model, [a.id, ...ids.filter((id) => groupOf(model, id))]);
    const all = [...a.memberIds, ...ids];
    const m = alignBareCorpus(putAssembly(model, { ...a, memberIds: all }), ids, all);
    return { model: absorbInGroup(withMemberMarks(m), parent, a.id, ids) };
  },
});

export const assemblyRemoveMember = defineCommand<{ assemblyId: Id; memberIds: Id[] }>({
  name: 'assembly.removeMember',
  label: 'Vyjmout ze sestavy',
  description:
    'Vyjme atypy memberIds ze sestavy assemblyId (zůstanou stát, dostanou vlastní volné označení A12…). ' +
    'Společné díly se zkrátí, pracovní deska se rozdělí a část nad vyjmutými kusy jde s nimi; sestava bez členů zanikne.',
  group: GROUP,
  params: S.object({ assemblyId: S.id, memberIds: MEMBER_IDS }, ['assemblyId', 'memberIds']),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    const bad = p.memberIds.find((id) => !a.memberIds.includes(id));
    if (bad) fail('invalid-params', `memberIds: ${bad} není členem sestavy ${a.mark}`);
    const notes: string[] = [];
    const whole = a.memberIds.every((id) => p.memberIds.includes(id));
    const m = whole ? model : withSplitDecks(model, p.memberIds, ctx.newId, notes);
    return {
      model: keepInGroup(model, withoutMembers(m, a, p.memberIds), a.id),
      ...(notes.length && { notes }),
    };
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
    'se smažou (Revit Disassemble). Sestava ve skupině: kusy v ní zůstanou.',
  group: GROUP,
  params: S.object({ assemblyId: S.id }, ['assemblyId']),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    return { model: keepInGroup(model, withoutMembers(model, a, a.memberIds), a.id) };
  },
});
