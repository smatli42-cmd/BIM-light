// Úchytka čela jako typ předmětu (navrh-jednotny-predmet J5): parametr `handle` příkazů cabinet.setSpace
// a cabinet.setFront. typeId = hotový typ (šablona madlo / knoflík / lišta); template + params = typ téže
// šablony se stejnými parametry, jinak nový („Madlo rozteč 160 mm“, označení U1…); template push = tlačný
// otvírač (pravidlo bez typu). Poloha (orient, place, side, edge) zůstane z dosavadní úchytky.
import {
  HANDLE_SIZE_KEY,
  HANDLE_TEMPLATES,
  handleKindOf,
  handleTemplateOf,
  type CabinetHandleSpec,
  type HandleTemplateId,
} from '../../cabinet/handle-type.ts';
import { TEMPLATE_BAR } from '../../cabinet/templates.ts';
import type { SpaceNode } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { TEMPLATES } from '../../item/templates/index.ts';
import type { ItemParams } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { checkedParams, PARAMS_SCHEMA } from '../item/shared.ts';
import { newItemType } from '../item/types.ts';

/** Úchytka v parametru příkazu. */
export interface HandleParam {
  readonly typeId?: Id;
  readonly template?: HandleTemplateId | 'push';
  readonly params?: ItemParams;
}

export const HANDLE_PARAM_DOC =
  'handle = úchytka čel: {typeId} = typ předmětu úchytky (itemType.create se šablonou handleBar / ' +
  'handleKnob / handleEdge), nebo {template, params}: handleBar = madlo (params.length = rozteč, výchozí ' +
  '160), handleKnob = knoflík (params.diameter, výchozí 30), handleEdge = úchytková lišta po horní hraně ' +
  '(params.length, 0 = celá hrana), push = tlačný otvírač; použije typ téže šablony se stejnými ' +
  'parametry, jinak ho založí. null = bez úchytky. Poloha úchytky zůstane (cabinet.setHandle).';

export const HANDLE_SCHEMA: JsonSchema = {
  oneOf: [
    S.object(
      {
        typeId: S.id,
        template: S.enumOf([...HANDLE_TEMPLATES, 'push'], 'šablona úchytky nebo push = tlačný otvírač'),
        params: PARAMS_SCHEMA,
      },
      [],
    ),
    { type: 'null' },
  ],
};

const sameParams = (a: ItemParams, b: ItemParams) => Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);

/** Jméno nového typu úchytky podle hlavního rozměru. */
function autoName(tpl: HandleTemplateId, p: ItemParams): string {
  const v = p[HANDLE_SIZE_KEY[tpl]];
  if (tpl === 'handleBar') return `Madlo rozteč ${v} mm`;
  if (tpl === 'handleKnob') return `Knoflík Ø ${v} mm`;
  return v ? `Úchytková lišta ${v} mm` : 'Úchytková lišta';
}

/** Typ úchytky parametru: zadaný, nalezený nebo nový (model s ním); push = bez typu. */
export function handleTypeFor(
  model: Model,
  ctx: CommandContext,
  h: HandleParam,
): { model: Model; typeId: Id | undefined } {
  if (h.typeId) {
    const t = model.itemTypes[h.typeId];
    if (!t) fail('not-found', `handle.typeId: typ ${h.typeId} neexistuje`);
    if (!handleTemplateOf(t))
      fail('invalid-params', `handle.typeId: typ ${t.name} není úchytka (šablona madlo, knoflík nebo lišta)`);
    return { model, typeId: t.id };
  }
  if (h.template === 'push') return { model, typeId: undefined };
  if (!h.template)
    return fail('invalid-params', 'handle: zadej typeId, nebo template (handleBar / … / push)');
  const params = checkedParams(TEMPLATES[h.template], {}, h.params ?? {});
  const have = Object.values(model.itemTypes).find(
    (t) => handleTemplateOf(t) === h.template && sameParams(t.params, params),
  );
  if (have) return { model, typeId: have.id };
  const got = newItemType(model, ctx, h.template, { name: autoName(h.template, params), params });
  return { model: got.model, typeId: got.type.id };
}

/** Nové pravidlo úchytky: typ z parametru, poloha z dosavadní úchytky (jen madlo a knoflík ji mají). */
export function withHandleType(
  model: Model,
  old: CabinetHandleSpec | undefined,
  typeId: Id | undefined,
): CabinetHandleSpec {
  const { typeId: _t, ...place } = old ?? {};
  const kind = handleKindOf(model, typeId ? { typeId } : {});
  const keep = kind === 'bar' || kind === 'knob';
  return { ...(typeId && { typeId }), ...(keep && place) };
}

/** Přihrádky šablony skříně se zástupnými madly nahrazenými typy projektu (cabinet.fromTemplate). */
export function withTemplateHandles(
  model: Model,
  ctx: CommandContext,
  spaces: SpaceNode,
): { model: Model; spaces: SpaceNode } {
  let m = model;
  const walk = (n: SpaceNode): SpaceNode => {
    if (n.kind === 'split') return { ...n, children: n.children.map(walk) };
    const id = n.handle?.typeId;
    if (!id?.startsWith(TEMPLATE_BAR)) return n;
    const length = Number(id.slice(TEMPLATE_BAR.length));
    const got = handleTypeFor(m, ctx, { template: 'handleBar', params: { length } });
    m = got.model;
    return { ...n, handle: withHandleType(m, n.handle, got.typeId) };
  };
  const out = walk(spaces);
  return { model: m, spaces: out };
}
