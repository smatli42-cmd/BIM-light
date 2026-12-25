// Společné pro příkazy předmětů (návrh volného nábytku 5): vyhledání, kontrola parametrů šablony, označení.
import type { Id } from '../../ids/index.ts';
import { paramsProblem, fullParams, type ItemTemplate } from '../../item/templates/index.ts';
import type { Item, ItemParams, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import type { JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Nábytek';

export const itemOf = (m: Model, id: Id): Item =>
  m.items[id] ?? fail('not-found', `Předmět ${id} neexistuje`);
export const itemTypeOf = (m: Model, id: Id): ItemType =>
  m.itemTypes[id] ?? fail('not-found', `Typ předmětu ${id} neexistuje`);

export const putItem = (m: Model, it: Item): Model => ({ ...m, items: { ...m.items, [it.id]: it } });
export const putItemType = (m: Model, t: ItemType): Model => ({
  ...m,
  itemTypes: { ...m.itemTypes, [t.id]: t },
});

export const PARAMS_SCHEMA: JsonSchema = {
  type: 'object',
  description: 'parametry šablony (klíče a rozsahy vypíše dotaz item.templates); chybějící = výchozí',
};
export const TEMPLATE_SCHEMA: JsonSchema = {
  type: 'string',
  description:
    'šablona: id vlastní šablony projektu (itemTemplate.create, seznam item.templates), nebo vestavěná: chair = židle, armchair = křeslo, sofa = pohovka rovná, cornerSofa = pohovka rohová s lehátkem, ' +
    'table = stůl, coffeeTable = konferenční stolek, desk = psací stůl, bed = postel, nightstand = noční stolek, ' +
    'dresser = komoda, tvStand = TV stolek, sink = dřez do desky; spotřebiče: oven = trouba, ' +
    'microwave = mikrovlnka, compactOven = kompaktní trouba, dishwasher = myčka, fridge = lednice, ' +
    'coffeeMachine = kávovar, warmingDrawer = zásuvka na ohřev, hob = varná deska, hood = digestoř; ' +
    'vybavení: radiator = radiátor deskový (topení pod stolem / pultem), printer = tiskárna kancelářská; ' +
    'cushionPanel = čalouněný panel (sedák, opěrák, polštář na dvířka, bok, stěnu nebo mezi skříně)',
};

/** Úplné a zkontrolované parametry šablony; česká chyba při rozporu. Vlastní šablona převede ano/ne na 1/0. */
export function checkedParams(t: ItemTemplate, base: ItemParams, change: ItemParams = {}): ItemParams {
  const raw = { ...fullParams(t, base), ...change };
  const p = t.normalize ? t.normalize(raw) : raw;
  const err = paramsProblem(t, p);
  if (err) fail('invalid-params', err);
  return p;
}

/** Ruční označení typu: neprázdné a jiné než u ostatních typů (výkaz a popisky je rozlišují). */
export function checkedMark(m: Model, mark: string, own?: Id): string {
  const v = mark.trim();
  if (!v) fail('invalid-params', 'mark: označení typu nesmí být prázdné');
  if (Object.values(m.itemTypes).some((t) => t.mark === v && t.id !== own))
    fail('invalid-params', `mark: označení ${v} už má jiný typ předmětu`);
  return v;
}

/** Další volné označení typu (Ž1, Ž2…). */
export function nextMark(m: Model, t: ItemTemplate): string {
  const prefix = t.markPrefix;
  const used = new Set(Object.values(m.itemTypes).map((t) => t.mark));
  let n = 1;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}
