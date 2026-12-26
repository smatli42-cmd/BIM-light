// Výjimka z pořadí nábytku v půdorysu (STAV-zakryvani-pudorys): podle výšky, vždy navrchu, vždy vespod.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { PLAN_ORDERS, type PlanOrder } from '../../plan-cover/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const withOrder = <T extends { readonly planOrder?: PlanOrder }>(x: T, order: PlanOrder | null): T => {
  const { planOrder: _old, ...rest } = x;
  return (order ? { ...rest, planOrder: order } : rest) as T;
};

function put(m: Model, id: Id, order: PlanOrder | null): Model {
  const c = m.cabinets[id];
  if (c) return { ...m, cabinets: { ...m.cabinets, [id]: withOrder(c, order) } };
  const it = m.items[id];
  if (it) return { ...m, items: { ...m.items, [id]: withOrder(it, order) } };
  const w = m.worktops[id];
  if (w) return { ...m, worktops: { ...m.worktops, [id]: withOrder(w, order) } };
  return fail('not-found', `Skříň, předmět ani pracovní deska ${id} neexistuje`);
}

export const furnitureSetPlanOrder = defineCommand<{ elementIds: Id[]; order: 'auto' | PlanOrder }>({
  name: 'furniture.setPlanOrder',
  label: 'Pořadí v půdorysu',
  description:
    'Pořadí nábytku v půdorysu, kde se kusy překrývají (skříně, předměty, pracovní desky elementIds): auto = ' +
    'podle výšky (co je pod vyšším dílem, je zakryté), top = vždy navrchu (zakryje i vyšší kusy), bottom = ' +
    'vždy vespod (nezakrývá nic). Platí ve všech půdorysech. Čím je kus zakrytý, řekne furniture.planCover.',
  group: 'Nábytek',
  params: S.object(
    {
      elementIds: { type: 'array', items: S.id, minItems: 1 },
      order: S.enumOf(['auto', ...PLAN_ORDERS], 'podle výšky / vždy navrchu / vždy vespod'),
    },
    ['elementIds', 'order'],
  ),
  run: (model, p) => ({
    model: p.elementIds.reduce((m, id) => put(m, id, p.order === 'auto' ? null : p.order), model),
  }),
});
