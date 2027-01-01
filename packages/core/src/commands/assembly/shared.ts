// Společné části příkazů sestavy nábytku (A5): vyhledání, kontrola členů, označení sestavy.
import { assemblyOfMember } from '../../furniture-assembly/members.ts';
import type { FurnitureAssembly } from '../../furniture-assembly/types.ts';
import { withMarks } from '../../furniture/marks.ts';
import type { Id } from '../../ids/index.ts';
import type { Model, Status } from '../../model/types.ts';
import type { JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Nábytek';

export const MEMBER_IDS: JsonSchema = {
  type: 'array',
  items: { type: 'string' },
  minItems: 1,
  description: 'atypy (skříně, stoly, paravany – cabinet.list)',
};

export const assemblyOf = (m: Model, id: Id): FurnitureAssembly =>
  m.furnitureAssemblies?.[id] ?? fail('not-found', `Sestava ${id} neexistuje`);

export const putAssembly = (m: Model, a: FurnitureAssembly): Model => ({
  ...m,
  furnitureAssemblies: { ...m.furnitureAssemblies, [a.id]: a },
});

/** Noví členové: existující atypy na podlaží sestavy, žádný už v jiné sestavě. */
export function checkedMembers(m: Model, ids: readonly Id[], storeyId?: Id): { ids: Id[]; storeyId: Id } {
  const list = [...new Set(ids)];
  if (!list.length) fail('invalid-params', 'memberIds: sestava potřebuje aspoň jednoho člena');
  if (list.some((id) => m.groups[id]))
    fail('invalid', 'Skupina nejde do sestavy (sestava nesmí obsahovat skupinu)');
  const cabs = list.map(
    (id) => m.cabinets?.[id] ?? fail('not-found', `Atyp ${id} neexistuje (jen skříně a stoly)`),
  );
  const sid = storeyId ?? (cabs[0]?.storeyId as Id);
  if (cabs.some((c) => c.storeyId !== sid))
    fail('invalid-params', 'memberIds: členové sestavy musí být na jednom podlaží');
  for (const c of cabs) {
    if (c.shared) fail('invalid', `${c.name} ${c.mark} je společný díl sestavy – členem být nemůže`);
    const other = assemblyOfMember(m, c.id);
    if (other) fail('invalid', `Atyp ${c.mark || c.id} už je v sestavě ${other.mark}`);
  }
  return { ids: list, storeyId: sid };
}

/** Stav sestavy nebo desky podle jejích kusů; různé stavy = nový. */
export const sharedStatus = (of: readonly { readonly status: Status }[]): Status =>
  of[0] && of.every((c) => c.status === of[0]?.status) ? of[0].status : 'new';

/** Odebraní členové přijdou o podřízené označení; vlastní (A12…) dostanou v kroku po příkazu (type-marks.ts). */
export const freeMarks = (m: Model, ids: readonly Id[]): Model =>
  withMarks(m, new Map(ids.flatMap((id) => (m.cabinets[id] ? [[id, ''] as const] : []))));
