// Společné pomocníky příkazů skupin: hledání, další volný název („V1-2“), zápis záznamů.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Group, GroupType } from '../../group/types.ts';
import { copyGroupContent, withCopiedExcluded } from '../../group/copy.ts';
import { placed, type Similarity } from '../../group/placement.ts';
import type { CommandContext } from '../types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;

export function groupRec(m: Model, id: Id): Group {
  return m.groups[id] ?? fail('not-found', `Skupina ${id} neexistuje`);
}

export function groupTypeOf(m: Model, g: Group): GroupType {
  return m.groupTypes[g.typeId] ?? fail('not-found', `Typ skupiny ${g.typeId} neexistuje`);
}

/** Název další samostatné skupiny: „V1“ → „V1-2“, „V1-3“…; „V1-2“ → „V1-3“ (stejný základ). */
export function nextGroupName(m: Model, name: string): string {
  const base = name.replace(/-\d+$/, '');
  const used = new Set(Object.values(m.groupTypes).map((t) => t.name));
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Výchozí název nové skupiny „Skupina N“. */
export function defaultGroupName(m: Model): string {
  const used = new Set(Object.values(m.groupTypes).map((t) => t.name));
  for (let n = 1; ; n++) if (!used.has(`Skupina ${n}`)) return `Skupina ${n}`;
}

export const putGroups = (m: Model, groups: readonly Group[], types: readonly GroupType[] = []): Model => ({
  ...m,
  groups: { ...m.groups, ...Object.fromEntries(groups.map((g) => [g.id, g])) },
  groupTypes: { ...m.groupTypes, ...Object.fromEntries(types.map((t) => [t.id, t])) },
});

export function cleanName(name: string | undefined): string | null {
  const t = (name ?? '').trim();
  return t ? t : null;
}

/** Název typu skupiny se nesmí opakovat (skupiny-rozbor chyba 6); `own` = typ, který se přejmenovává. */
export function assertFreeName(m: Model, name: string, own?: Id): string {
  const taken = Object.values(m.groupTypes).some((t) => t.id !== own && t.name === name);
  return taken ? fail('invalid', `Skupina „${name}“ už existuje – zvolte jiný název`) : name;
}

/** Nový typ samostatné kopie (název s pořadovým číslem), nebo null u propojené. */
export const typeFor = (m: Model, src: Group, linked: boolean, ctx: CommandContext): GroupType | null =>
  linked ? null : { id: ctx.newId(), name: nextGroupName(m, groupTypeOf(m, src).name) };

/** Nová instance skupiny: obsah zkopírovaný shodností `t`, umístění t ∘ umístění originálu. */
export function placeInstance(
  model: Model,
  src: Group,
  t: Similarity,
  linked: boolean,
  ctx: CommandContext,
): { model: Model; id: Id } {
  const r = copyGroupContent(model, src.id, t, ctx);
  if (!r.memberIds.length) fail('invalid', 'Skupina nemá prvky, které jde kopírovat');
  const type = typeFor(r.model, src, linked, ctx);
  const g: Group = {
    ...withCopiedExcluded(src, r.map),
    id: ctx.newId(),
    typeId: type?.id ?? src.typeId,
    placement: placed(t, src.placement),
    memberIds: r.memberIds,
  };
  return { model: putGroups(r.model, [g], type ? [type] : []), id: g.id };
}
