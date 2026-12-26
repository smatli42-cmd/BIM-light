// Materiály rolí jen jednoho kusu (menu nábytku, Potah › Změnit): kus přejde na typ stejného tvaru s jinými materiály –
// hotový se najde, jinak vznikne vedle původního; ostatní kusy zůstanou.
import type { Id } from '../../ids/index.ts';
import type { ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { typeWithMaterials } from '../cabinet/part-type.ts';
import type { JsonSchema } from '../schema.ts';
import type { CommandContext } from '../types.ts';
import { itemOf, itemTypeOf, putItem } from './shared.ts';

export const MATERIALS_SCHEMA: JsonSchema = {
  type: 'object',
  additionalProperties: true,
  description:
    'materiály rolí jen tohoto kusu { role: id materiálu } (panel: fabric = potah, foam, board); najde nebo založí ' +
    'se typ s nimi, ostatní kusy zůstanou',
};

/** Typ s jinými materiály rolí: hotový, nebo nový vedle původního. */
export function dressed<T extends { model: Model; type: ItemType }>(
  r: T,
  ctx: CommandContext,
  materials?: Readonly<Record<string, Id>>,
) {
  if (!materials) return r;
  const got = typeWithMaterials(r.model, ctx, r.type.id, materials, 'item');
  return { model: got.model, type: itemTypeOf(got.model, got.typeId) };
}

/** Kus s jinými materiály rolí; ostatní kusy téhož typu zůstanou. */
export function redressed(
  m: Model,
  id: Id,
  materials: Readonly<Record<string, Id>>,
  ctx: CommandContext,
): Model {
  const it = itemOf(m, id);
  const got = typeWithMaterials(m, ctx, it.typeId, materials, 'item');
  return putItem(got.model, { ...it, typeId: got.typeId });
}
