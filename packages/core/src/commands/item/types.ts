// Typy předmětů (návrh volného nábytku 5, základ 21): typ = šablona, výchozí parametry nových kusů, materiály
// podle role a označení. Změna rozměru kusu typ nemění (rozhodnutí uživatele 2026-12-12 „Ano, u kusu“).
import { handleTypeIds } from '../../cabinet/handle-type.ts';
import type { Id } from '../../ids/index.ts';
import { typeFunctionFields } from '../../item/functions.ts';
import { sourceKey, sourceOf, templateFor, typeTemplate } from '../../item/template-for.ts';
import type { ItemParams, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { ensureMaterial } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  checkedMark,
  checkedParams,
  GROUP,
  itemOf,
  itemTypeOf,
  nextMark,
  PARAMS_SCHEMA,
  putItemType,
  TEMPLATE_SCHEMA,
} from './shared.ts';

/** Nový typ ze šablony: materiály rolí z knihovny (načtou se do projektu). */
export function newItemType(
  model: Model,
  ctx: CommandContext,
  template: string,
  o: { name?: string; mark?: string; params?: ItemParams },
): { model: Model; type: ItemType } {
  const source =
    sourceOf(model, template) ??
    fail('invalid-params', `template: šablona ${template} neexistuje (seznam vypíše item.templates)`);
  const t = templateFor(model, source);
  let m = model;
  const materials: Record<string, Id | null> = {};
  for (const r of t.roles) {
    const got = r.material ? ensureMaterial(m, r.material, ctx.newId) : { model: m, id: null };
    m = got.model;
    materials[r.key] = got.id;
  }
  const params = checkedParams(t, o.params ?? {});
  const type: ItemType = {
    id: ctx.newId(),
    name: o.name?.trim() || t.name,
    mark: o.mark !== undefined ? checkedMark(m, o.mark) : nextMark(m, t),
    ...typeFunctionFields(t),
    source,
    params,
    materials,
    ...(t.appliance && { appliance: t.appliance }),
  };
  return { model: putItemType(m, type), type };
}

export const itemTypeCreate = defineCommand<{
  template: string;
  name?: string;
  mark?: string;
  params?: ItemParams;
}>({
  name: 'itemType.create',
  label: 'Nový typ předmětu',
  description:
    'Založí typ předmětu (volný nábytek) ze šablony template s výchozími parametry params pro nové kusy. ' +
    'Označení mark se doplní samo (Ž1, S1, P1, L1). Parametry a rozsahy šablon vypíše dotaz item.templates.',
  group: GROUP,
  examples: [{ template: 'table', name: 'Jídelní stůl', params: { width: 1800, chairs: 6 } }],
  params: S.object(
    {
      template: TEMPLATE_SCHEMA,
      name: { type: 'string', description: 'název typu' },
      mark: { type: 'string', description: 'označení typu' },
      params: PARAMS_SCHEMA,
    },
    ['template'],
  ),
  run(model, p, ctx) {
    const r = newItemType(model, ctx, p.template, p);
    return { model: r.model, created: [r.type.id] };
  },
});

export const itemTypeUpdate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  params?: ItemParams;
  materials?: Record<string, Id | null>;
}>({
  name: 'itemType.update',
  label: 'Upravit typ předmětu',
  description:
    'Změní název, označení, výchozí parametry (jen pro nové kusy – vložené kusy si nesou vlastní) nebo ' +
    'materiály rolí typu předmětu (role vypíše item.templates; null = bez materiálu). Úchytka čel skříně bere ' +
    'míry z typu – změna params platí pro všechna čela s tímto typem.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název typu' },
      mark: { type: 'string', description: 'označení typu' },
      params: PARAMS_SCHEMA,
      materials: { type: 'object', description: 'role → id materiálu nebo null' },
    },
    ['typeId'],
  ),
  run(model, p) {
    const t = itemTypeOf(model, p.typeId);
    const roles = typeTemplate(model, t).roles.map((r) => r.key);
    for (const [k, v] of Object.entries(p.materials ?? {})) {
      if (!roles.includes(k))
        fail('invalid-params', `materials: šablona nemá roli ${k} (má ${roles.join(', ')})`);
      if (v !== null && !model.materials[v]) fail('not-found', `Materiál ${v} neexistuje`);
    }
    const name = p.name?.trim();
    if (p.name !== undefined && !name) fail('invalid-params', 'name: typ předmětu potřebuje název');
    const next: ItemType = {
      ...t,
      ...(name && { name }),
      ...(p.mark !== undefined && { mark: checkedMark(model, p.mark, t.id) }),
      ...(p.params && { params: checkedParams(typeTemplate(model, t), t.params, p.params) }),
      ...(p.materials && { materials: { ...t.materials, ...p.materials } }),
    };
    return { model: putItemType(model, next) };
  },
});

export const itemTypeDuplicate = defineCommand<{ typeId: Id; name?: string; itemIds?: Id[] }>({
  name: 'itemType.duplicate',
  label: 'Duplikovat typ předmětu',
  description:
    'Kopie typu předmětu s dalším volným označením (a názvem name), i s údaji spotřebiče; itemIds = kusy, ' +
    'které hned přepne na kopii (Duplikovat typ v info boxu). Vrací id nového typu.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      itemIds: { type: 'array', items: S.id, description: 'kusy, které dostanou nový typ' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const t = itemTypeOf(model, p.typeId);
    const moved = (p.itemIds ?? []).map((id) => itemOf(model, id));
    if (moved.some((it) => sourceKey(itemTypeOf(model, it.typeId).source) !== sourceKey(t.source)))
      fail('invalid-params', 'itemIds: kus jiné šablony nemůže dostat kopii tohoto typu');
    const copy: ItemType = {
      ...t,
      id: ctx.newId(),
      name: p.name?.trim() || `${t.name} (kopie)`,
      mark: nextMark(model, typeTemplate(model, t)),
    };
    const withType = putItemType(model, copy);
    const items = Object.fromEntries(moved.map((it) => [it.id, { ...it, typeId: copy.id }]));
    return { model: { ...withType, items: { ...withType.items, ...items } }, created: [copy.id] };
  },
});

export const itemTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'itemType.delete',
  label: 'Smazat typ předmětu',
  description: 'Smaže typ předmětu; typ, podle kterého jsou vložené kusy, smazat nejde (nejdřív smaž kusy).',
  group: GROUP,
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, { typeId }) {
    itemTypeOf(model, typeId);
    const used = Object.values(model.items).filter((i) => i.typeId === typeId).length;
    if (used) fail('invalid-params', `Typ předmětu je použitý (${used} ks) – nejdřív smaž nebo přepni kusy`);
    const fronts = handleUses(model, typeId);
    if (fronts)
      fail('invalid-params', `Typ je úchytka čel ${fronts} skříní – nejdřív jim nastav jinou úchytku`);
    const { [typeId]: _gone, ...rest } = model.itemTypes;
    return { model: { ...model, itemTypes: rest } };
  },
});

/** Počet skříní a typů skříní, jejichž pravidlo čel používá typ jako úchytku (J5). */
export function handleUses(model: Model, typeId: Id): number {
  const bodies = [
    ...Object.values(model.cabinets ?? {}),
    ...Object.values(model.cabinetTypes ?? {}).map((t) => t.body),
  ];
  return bodies.filter((c) => [...handleTypeIds(c.spaces), ...handleTypeIds(c.fronts)].includes(typeId))
    .length;
}
