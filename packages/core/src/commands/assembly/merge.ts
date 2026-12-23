// Sloučení sestav (editor nábytku › Sloučit s jinou sestavou; navrh-skupina-sestava 3.1, 3.9, Rozhodl Code S2 1–3): zůstane první
// sestava (id, značka, název), ostatní se do ní vlijí i se společnými díly (pevný rozsah od – do), volné kusy
// přibudou. Kusy musí ležet ve stejné skupině nebo mimo skupiny; skupina pak drží výslednou sestavu.
import { withMemberMarks } from '../../furniture-assembly/follow.ts';
import { pieceAssembly } from '../../furniture-assembly/members.ts';
import { rangeMembers } from '../../furniture-assembly/shared-range.ts';
import { sharedParts } from '../../furniture-assembly/shared-follow.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { FurnitureAssembly } from '../../furniture-assembly/types.ts';
import { assemblyWorktops, swapMembers } from '../../group/assembly-slot.ts';
import { groupOf } from '../../group/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { checkedMembers } from './shared.ts';

export interface Units {
  /** Sestavy ve výběru v pořadí výběru (první zůstane). */
  readonly owners: readonly FurnitureAssembly[];
  /** Skříně mimo sestavy. */
  readonly loose: readonly Id[];
}

/** Výběr rozdělený na sestavy a volné skříně; skupina ve výběru se odmítne (kap. 4, Rozhodl Code S2 8). */
export function unitsOf(m: Model, ids: readonly Id[]): Units {
  const owners: FurnitureAssembly[] = [];
  const loose: Id[] = [];
  for (const id of ids) {
    if (m.groups[id])
      fail('invalid', 'Skupina nejde do sestavy (sestava nesmí obsahovat skupinu) – vyber jen nábytek');
    const a = m.furnitureAssemblies[id] ?? pieceAssembly(m, id);
    if (a) {
      if (!owners.includes(a)) owners.push(a);
    } else if (!m.worktops[id] && !loose.includes(id)) loose.push(id);
  }
  return { owners, loose };
}

/** Přímá skupina, ve které leží všechny kusy (null = mimo skupiny); kusy z různých skupin se odmítnou. */
export function commonGroup(m: Model, units: readonly Id[]): Id | null {
  const set = new Set(units.map((id) => groupOf(m, id)));
  if (set.size > 1)
    fail('invalid', 'Kusy leží v různých skupinách (nebo jen část ve skupině) – sestavu z nich udělat nejde');
  return [...set][0] ?? null;
}

/** Společné díly vlité sestavy: patří cílové, rozsah od – do se zafixuje na dosavadní kusy. */
function adoptShared(m: Model, from: FurnitureAssembly, to: FurnitureAssembly): Model {
  const cabinets = { ...m.cabinets };
  for (const c of sharedParts(m, from.id)) {
    const s = c.shared;
    if (!s) continue;
    const row = rangeMembers(m, from, s);
    const first = row[0]?.id ?? s.from;
    const last = row[row.length - 1]?.id ?? s.to;
    const ends = { ...(first && { from: first }), ...(last && { to: last }) };
    cabinets[c.id] = { ...c, mark: '', shared: { ...s, assemblyId: to.id, ...ends } };
  }
  return { ...m, cabinets };
}

/** Díly cílové sestavy, které by se překryly se stejným dílem vlité, zůstanou jen na dosavadních kusech. */
function keepRanges(m: Model, target: FurnitureAssembly, others: readonly FurnitureAssembly[]): Model {
  const same = (a: Cabinet, b: Cabinet) =>
    (['kind', 'face', 'row'] as const).every((k) => a.shared?.[k] === b.shared?.[k]);
  const theirs = others.flatMap((o) => sharedParts(m, o.id));
  const cabinets = { ...m.cabinets };
  for (const c of sharedParts(m, target.id)) {
    const row = c.shared && theirs.some((x) => same(x, c)) ? rangeMembers(m, target, c.shared) : [];
    const [first, last] = [row[0], row[row.length - 1]];
    if (c.shared && first && last)
      cabinets[c.id] = { ...c, shared: { ...c.shared, from: first.id, to: last.id } };
  }
  return { ...m, cabinets };
}

/** Sloučí sestavy `others` a volné kusy `loose` do sestavy `target`. */
export function mergeInto(
  model: Model,
  target: FurnitureAssembly,
  others: readonly FurnitureAssembly[],
  loose: readonly Id[],
  name?: string,
): Model {
  if (others.some((a) => a.storeyId !== target.storeyId))
    fail('invalid-params', 'memberIds: sestavy jsou na různých podlažích – sloučit je nejde');
  const parent = commonGroup(model, [target.id, ...others.map((a) => a.id), ...loose]);
  const ids = loose.length ? checkedMembers(model, loose, target.storeyId).ids : [];
  let m = others.reduce((acc, o) => adoptShared(acc, o, target), keepRanges(model, target, others));
  const memberIds = [...target.memberIds, ...others.flatMap((a) => a.memberIds), ...ids];
  const gone = new Set(others.map((a) => a.id));
  const furnitureAssemblies = Object.fromEntries(
    Object.entries(m.furnitureAssemblies).filter(([id]) => !gone.has(id)),
  );
  const merged = { ...target, memberIds, ...(name?.trim() && { name: name.trim() }) };
  m = withMemberMarks({ ...m, furnitureAssemblies: { ...furnitureAssemblies, [target.id]: merged } });
  return absorbInGroup(m, parent, target.id, [...gone, ...ids]);
}

/** Ve skupině `parent` nahradí sestava `id` dosavadní kusy `pieces` a desky, které jsou teď její. */
export function absorbInGroup(m: Model, parent: Id | null, id: Id, pieces: readonly Id[]): Model {
  if (!parent) return m;
  return swapMembers(m, parent, new Set([...pieces, ...assemblyWorktops(m, id), id]), [id]);
}
