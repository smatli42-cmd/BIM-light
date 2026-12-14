// Kusy předmětů (návrh volného nábytku 5): vložení podle typu nebo rovnou ze šablony (typ se založí, nebo se
// použije existující typ téže šablony), úprava parametrů a polohy kusu, smazání. Parametry nese kus
// (rozhodnutí uživatele 2026-12-12), typ dává výchozí sadu.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item, ItemParams, ItemTemplateId } from '../../item/types.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import type { ApplianceHost } from '../../appliance/types.ts';
import { checkedHost, HOST_SCHEMA, putInHost } from '../appliance/host.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  checkedParams,
  GROUP,
  itemOf,
  itemTypeOf,
  PARAMS_SCHEMA,
  putItem,
  TEMPLATE_SCHEMA,
} from './shared.ts';
import { newItemType } from './types.ts';
import { templateOf } from '../../item/templates/index.ts';

interface PlaceParams {
  typeId?: Id;
  template?: ItemTemplateId;
  storeyId?: Id;
  point?: Vec2;
  host?: ApplianceHost;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  params?: ItemParams;
  status?: Status;
}

/** Typ pro vložení: zadaný, první typ šablony v projektu, nebo nový ze šablony. */
function typeFor(model: Model, p: PlaceParams, ctx: CommandContext) {
  if (p.typeId) return { model, type: itemTypeOf(model, p.typeId) };
  if (!p.template) return fail('invalid-params', 'typeId nebo template: předmět potřebuje typ nebo šablonu');
  const have = Object.values(model.itemTypes).find((t) => t.source.template === p.template);
  return have ? { model, type: have } : newItemType(model, ctx, p.template, {});
}

export const itemPlace = defineCommand<PlaceParams>({
  name: 'item.place',
  label: 'Vložit předmět',
  description:
    'Vloží předmět (volný nábytek: židle, stůl, pohovka, postel) podle typu typeId, nebo ze šablony template ' +
    '(použije typ šablony v projektu, jinak ho založí). point = střed zadní hrany, rotation = natočení čela ' +
    '(0 = čelo k −y, ° proti směru hodin), mirrored = zrcadlově. params přepíšou výchozí parametry typu jen ' +
    'u tohoto kusu (typ se nemění). Spotřebič (oven, dishwasher…) jde s host = { cabinetId, path } do ' +
    'přihrádky skříně: poloha a podlaží z přihrádky (storeyId a point netřeba), přihrádka bez polic s čelem ' +
    'none, u integrovaného spotřebiče (myčka, lednice) integrated. Vrací id předmětu.',
  group: GROUP,
  examples: [{ template: 'chair', storeyId: 'STOREY_ID', point: { x: 1000, y: 2000 }, rotation: 180 }],
  params: S.object(
    {
      typeId: S.id,
      template: TEMPLATE_SCHEMA,
      storeyId: S.id,
      point: S.point,
      rotation: S.number('natočení čela (°), výchozí 0 = čelo k −y'),
      mirrored: { type: 'boolean', description: 'zrcadlově (područka, přehyb přikrývky na druhé straně)' },
      elevation: S.number('spodek nad podlahou (mm), výchozí 0'),
      params: PARAMS_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
      host: HOST_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    const host = p.host && checkedHost(model, p.host);
    const storeyId = host ? cabinetOf(model, host.cabinetId).storeyId : p.storeyId;
    const point = host ? { x: 0, y: 0 } : p.point;
    if (!storeyId || !point)
      fail('invalid-params', 'storeyId a point: předmět potřebuje podlaží a bod (nebo host)');
    storeyOf(model, storeyId);
    const r = typeFor(model, p, ctx);
    const it: Item = {
      id: ctx.newId(),
      ifcClass: r.type.kind === 'appliance' ? 'IfcElectricAppliance' : 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      typeId: r.type.id,
      storeyId,
      ...(r.type.kind === 'furniture' && { mark: nextFurnitureMark(r.model, 'item') }),
      point: { x: point.x, y: point.y },
      rotation: p.rotation ?? 0,
      mirrored: p.mirrored ?? false,
      elevation: p.elevation ?? templateOf(r.type.source.template).elevation ?? 0,
      params: checkedParams(r.type.source.template, r.type.params, p.params),
    };
    const out = host ? putInHost(r.model, it, host, ctx) : putItem(r.model, it);
    return { model: out, created: [it.id] };
  },
});

interface UpdateParams {
  itemId: Id;
  params?: ItemParams;
  point?: Vec2;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  typeId?: Id;
  status?: Status;
  host?: ApplianceHost | null;
}

export const itemUpdate = defineCommand<UpdateParams>({
  name: 'item.update',
  label: 'Upravit předmět',
  description:
    'Změní parametry kusu předmětu (rozměry, počet židlí…; jen tento kus, typ zůstává), polohu, natočení, ' +
    'zrcadlení, výšku nebo stav. typeId přepne kus na jiný typ téže šablony (parametry kusu se ponechají). ' +
    'host = { cabinetId, path } přesune spotřebič do přihrádky skříně, null ho z přihrádky uvolní (stojí dál ' +
    'na místě); poloha kusu v přihrádce se řídí přihrádkou.',
  group: GROUP,
  params: S.object(
    {
      itemId: S.id,
      params: PARAMS_SCHEMA,
      point: S.point,
      rotation: S.number('natočení čela (°)'),
      mirrored: { type: 'boolean', description: 'zrcadlově' },
      elevation: S.number('spodek nad podlahou (mm)'),
      typeId: S.id,
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
      host: { oneOf: [HOST_SCHEMA, { type: 'null' }] },
    },
    ['itemId'],
  ),
  run(model, p, ctx) {
    const it = itemOf(model, p.itemId);
    const template = itemTypeOf(model, it.typeId).source.template;
    if (p.typeId && itemTypeOf(model, p.typeId).source.template !== template)
      fail('invalid-params', 'typeId: jiný typ musí být ze stejné šablony');
    const next: Item = {
      ...it,
      ...(p.params && { params: checkedParams(template, it.params, p.params) }),
      ...(p.point && { point: { x: p.point.x, y: p.point.y } }),
      ...(p.rotation !== undefined && { rotation: p.rotation }),
      ...(p.mirrored !== undefined && { mirrored: p.mirrored }),
      ...(p.elevation !== undefined && { elevation: p.elevation }),
      ...(p.typeId && { typeId: p.typeId }),
      ...(p.status && { status: p.status }),
    };
    if (p.host) return { model: putInHost(model, next, p.host, ctx) };
    if (p.host === null) {
      const { host: _h, ...free } = next;
      return { model: putItem(model, free) };
    }
    return { model: putItem(model, next) };
  },
});

export const itemDelete = defineCommand<{ itemIds: Id[] }>({
  name: 'item.delete',
  label: 'Smazat předměty',
  description:
    'Smaže předměty itemIds (typy zůstanou v projektu). Totéž umí selection.delete s klíčem itemIds.',
  group: GROUP,
  params: S.object({ itemIds: { type: 'array', items: S.id, minItems: 1 } }, ['itemIds']),
  run(model, { itemIds }) {
    for (const id of itemIds) itemOf(model, id);
    const items = Object.fromEntries(Object.entries(model.items).filter(([id]) => !itemIds.includes(id)));
    return { model: { ...model, items } };
  },
});
