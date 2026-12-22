// Uložení typů popisek do projektu: první změna zapíše všechny vestavěné typy (label/registry.ts), aby šly
// dál upravit i smazat; název je v rámci druhu prvku jedinečný.
import type { Id } from '../../ids/index.ts';
import { LABEL_TARGET_DEFS } from '../../label/fields.ts';
import { labelTypesFor, labelTypesOf } from '../../label/registry.ts';
import type { LabelTarget, LabelType } from '../../label/types.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { fail } from '../types.ts';

export const labelTypeOf = (m: Model, id: Id): LabelType =>
  labelTypesOf(m.display)[id] ?? fail('not-found', `Typ popisky ${id} neexistuje (labelType.list)`);

const sameName = (a: string, b: string) => a.toLocaleLowerCase('cs') === b.toLocaleLowerCase('cs');

const taken = (m: Model, target: LabelTarget, name: string, but?: Id): boolean =>
  labelTypesFor(m.display, target).some((t) => t.id !== but && sameName(t.name, name));

/** Volný název v rámci druhu prvku: „Kolečko“ → „Kolečko (2)“. */
export const freeLabelName = (m: Model, target: LabelTarget, name: string, but?: Id): string =>
  uniqueName(
    labelTypesFor(m.display, target).flatMap((t) => (t.id === but ? [] : [t.name])),
    name,
  );

export const withTypes = (m: Model, labelTypes: Readonly<Record<Id, LabelType>>): Model => ({
  ...m,
  display: { ...m.display, labelTypes },
});

export function putLabelType(m: Model, t: LabelType): Model {
  if (taken(m, t.target, t.name, t.id))
    fail('invalid', `Typ popisky ${LABEL_TARGET_DEFS[t.target].genitive} „${t.name}“ už v projektu je`);
  return withTypes(m, { ...labelTypesOf(m.display), [t.id]: t });
}
