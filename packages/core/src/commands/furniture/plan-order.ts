// Výjimka z pořadí nábytku v půdorysu (STAV-zakryvani-pudorys): podle výšky, vždy navrchu, vždy vespod – u kusu,
// nebo u typu předmětu pro všechny jeho kusy, které nemají vlastní volbu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { PLAN_ORDERS, type PlanOrder } from '../../plan-cover/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

type OrderChoice = 'type' | 'auto' | PlanOrder;

function withOrder<O extends string, T extends { readonly planOrder?: O }>(x: T, order: O | null): T {
  const { planOrder: _old, ...rest } = x;
  return (order ? { ...rest, planOrder: order } : rest) as T;
}

function putPiece(m: Model, id: Id, choice: OrderChoice): Model {
  const it = m.items[id];
  if (it) return { ...m, items: { ...m.items, [id]: withOrder(it, choice === 'type' ? null : choice) } };
  // Skříň a pracovní deska typ nemají: podle typu je u nich podle výšky.
  const order = choice === 'type' || choice === 'auto' ? null : choice;
  const c = m.cabinets[id];
  if (c) return { ...m, cabinets: { ...m.cabinets, [id]: withOrder(c, order) } };
  const w = m.worktops[id];
  if (w) return { ...m, worktops: { ...m.worktops, [id]: withOrder(w, order) } };
  if (m.symbols[id]) return fail('invalid-params', 'Pořadí značky 2D mění symbol.update (planOrder)');
  return fail('not-found', `Skříň, předmět ani pracovní deska ${id} neexistuje`);
}

function putType(m: Model, id: Id, choice: OrderChoice): Model {
  const t = m.itemTypes[id] ?? fail('not-found', `Typ předmětu ${id} neexistuje`);
  if (choice === 'type') return fail('invalid-params', 'Typu předmětu zadej auto, top nebo bottom');
  return { ...m, itemTypes: { ...m.itemTypes, [id]: withOrder(t, choice === 'auto' ? null : choice) } };
}

const IDS: JsonSchema = { type: 'array', items: S.id, minItems: 1 };

export const furnitureSetPlanOrder = defineCommand<{
  elementIds?: Id[];
  typeIds?: Id[];
  order: OrderChoice;
}>({
  name: 'furniture.setPlanOrder',
  label: 'Pořadí v půdorysu',
  description:
    'Pořadí nábytku v půdorysu, kde se kusy překrývají: auto = podle výšky (co je pod vyšším dílem, je zakryté), ' +
    'top = vždy navrchu (zakryje i vyšší kusy), bottom = vždy vespod (nezakrývá nic). elementIds = skříně, ' +
    'předměty, pracovní desky; typeIds = typy předmětů (platí pro všechny kusy typu bez vlastní volby). Volba ' +
    'u kusu má přednost; order type vrátí předmět k volbě typu (výchozí stav; u skříně a desky = podle výšky). ' +
    'Platí ve všech půdorysech. Čím je kus zakrytý, řekne furniture.planCover. Značku 2D mění symbol.update.',
  group: 'Nábytek',
  params: S.object(
    {
      elementIds: { ...IDS, description: 'kusy' },
      typeIds: { ...IDS, description: 'typy předmětů' },
      order: S.enumOf(
        ['type', 'auto', ...PLAN_ORDERS],
        'podle typu / podle výšky / vždy navrchu / vždy vespod',
      ),
    },
    ['order'],
  ),
  run(model, p) {
    const [pieces, types] = [p.elementIds ?? [], p.typeIds ?? []];
    if (!pieces.length && !types.length) fail('invalid-params', 'Zadej elementIds nebo typeIds');
    const m = types.reduce((x, id) => putType(x, id, p.order), model);
    return { model: pieces.reduce((x, id) => putPiece(x, id, p.order), m) };
  },
});
