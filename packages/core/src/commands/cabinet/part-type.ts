// Typ vlastního dílu nábytku v parametru příkazu (STAV-tvary-3d D; stejně úchytka čela KOV): typeId = hotový typ,
// nebo template + params = typ téže šablony se stejnými mírami, jinak nový. Nový typ podnože a podpěry dostane
// u rolí bez materiálu kov podnože, ať má výpis i 3D materiál.
import { isPartType, libraryInProject } from '../../cabinet/custom-part.ts';
import { ROLE_MATERIAL_KEYS } from '../../cabinet/roles.ts';
import type { Id } from '../../ids/index.ts';
import { PART_LIBRARY } from '../../item-template/example-parts.ts';
import { PART_MOUNT_NAMES, type PartMount } from '../../item-template/furniture-part.ts';
import { templateFor } from '../../item/template-for.ts';
import type { ItemParams } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { checkedParams, PARAMS_SCHEMA, putItemType } from '../item/shared.ts';
import { addTemplate } from '../item/template.ts';
import { newItemType } from '../item/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { ensureMaterial } from './shared.ts';

/** Vlastní díl v parametru příkazu. */
export interface PartParam {
  readonly typeId?: Id;
  readonly template?: string;
  readonly params?: ItemParams;
}

export const partSchema = (description: string): JsonSchema => ({
  ...S.object(
    {
      typeId: S.id,
      template: {
        type: 'string',
        description: 'id vlastní šablony dílu nebo klíč vzoru z cabinet.partTemplates',
      },
      params: PARAMS_SCHEMA,
    },
    [],
  ),
  description,
});

export const sameParams = (a: ItemParams, b: ItemParams): boolean =>
  Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);

/**
 * Id šablony v projektu: vlastní šablona, nebo vzor knihovny (klíč PART_LIBRARY), který se do projektu přidá;
 * vzor, který v projektu už je (týž název a použití), se nepřidává znovu.
 */
function projectTemplate(
  model: Model,
  ctx: CommandContext,
  key: string,
  path: string,
): { model: Model; id: Id } {
  if (model.itemTemplates?.[key]) return { model, id: key };
  const lib = Object.hasOwn(PART_LIBRARY, key) ? PART_LIBRARY[key] : undefined;
  if (!lib)
    return fail(
      'not-found',
      `${path}.template: šablona ${key} neexistuje (seznam vypíše cabinet.partTemplates)`,
    );
  const have = libraryInProject(model, key);
  return have ? { model, id: have } : addTemplate(model, lib.def, ctx.newId());
}

/** Typ ze šablony: hotový se stejnými mírami, jinak nový. */
export function partTypeOfTemplate(
  given: Model,
  ctx: CommandContext,
  mount: PartMount,
  p: { readonly template: string; readonly params?: ItemParams | undefined },
  path: string,
): { model: Model; typeId: Id } {
  const { model, id } = projectTemplate(given, ctx, p.template, path);
  const tpl = templateFor(model, { custom: id });
  if (tpl.part?.mount !== mount)
    fail(
      'invalid-params',
      `${path}.template: šablona ${tpl.name} nemá uložení ${mount} (${PART_MOUNT_NAMES[mount]})`,
    );
  const params = checkedParams(tpl, {}, p.params ?? {});
  const have = Object.values(model.itemTypes).find(
    (t) => 'custom' in t.source && t.source.custom === id && sameParams(t.params, params),
  );
  if (have) return { model, typeId: have.id };
  const got = newItemType(model, ctx, id, { params });
  if (mount === 'front') return { model: got.model, typeId: got.type.id };
  const metal = ensureMaterial(got.model, ROLE_MATERIAL_KEYS.base, ctx.newId);
  const materials = Object.fromEntries(
    Object.entries(got.type.materials).map(([k, id]) => [k, id ?? metal.id]),
  );
  return { model: putItemType(metal.model, { ...got.type, materials }), typeId: got.type.id };
}

/** Typ dílu parametru: zadaný, nalezený nebo nový (model s ním). */
export function partTypeFor(
  model: Model,
  ctx: CommandContext,
  mount: PartMount,
  p: PartParam,
  path: string,
): { model: Model; typeId: Id } {
  if (p.typeId) {
    const t = model.itemTypes[p.typeId] ?? fail('not-found', `${path}.typeId: typ ${p.typeId} neexistuje`);
    if (!isPartType(model, t, mount))
      fail('invalid-params', `${path}.typeId: typ ${t.name} není ${PART_MOUNT_NAMES[mount]}`);
    return { model, typeId: t.id };
  }
  if (!p.template) return fail('invalid-params', `${path}: zadej typeId nebo template`);
  return partTypeOfTemplate(model, ctx, mount, { template: p.template, params: p.params }, path);
}
