// Kusy předmětů (návrh volného nábytku 5): vložení podle typu nebo rovnou ze šablony (typ se založí, nebo se
// použije existující typ téže šablony), úprava parametrů a polohy kusu, smazání. Parametry nese kus
// (rozhodnutí uživatele 2026-12-12), typ dává výchozí sadu.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item, ItemParams, ItemTemplateId } from '../../item/types.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { hoodElevation } from '../../appliance/hood.ts';
import { nicheProblem } from '../../appliance/host.ts';
import { HOST_SCHEMA, putInHost, resolveHost, type HostParam } from '../appliance/host.ts';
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
import { templateIfcClass, templateOf } from '../../item/templates/index.ts';

interface PlaceParams {
  typeId?: Id;
  template?: ItemTemplateId;
  storeyId?: Id;
  point?: Vec2;
  host?: HostParam;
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
    'Vloží předmět (volný nábytek: židle, stůl, pohovka, postel; vybavení: radiátor – topení pod stolem či ' +
    'pultem, tiskárna; spotřebiče) podle typu typeId, nebo ze šablony template ' +
    '(použije typ šablony v projektu, jinak ho založí). point = střed zadní hrany, rotation = natočení čela ' +
    '(0 = čelo k −y, ° proti směru hodin), mirrored = zrcadlově. params přepíšou výchozí parametry typu jen ' +
    'u tohoto kusu (typ se nemění). Spotřebič (oven, dishwasher…) jde s host = { cabinetId, path } do ' +
    'přihrádky skříně: poloha a podlaží z přihrádky (storeyId a point netřeba), přihrádka bez polic s čelem ' +
    'none, u integrovaného spotřebiče (myčka, lednice) integrated. host bez path = klik do skříňky: nejnižší ' +
    'volná přihrádka, kam se vejde; bez volné přihrádky stojí volně v point (s hláškou). Digestoř (hood) bez ' +
    'elevation: spodek 650 mm nad pracovní deskou pod ní, jinak 1 500 mm; radiátor 150 mm. Vrací id předmětu.',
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
    const r = typeFor(model, p, ctx);
    const notes: string[] = [];
    const host = p.host ? resolveHost(r.model, r.type, p.host, p.point, notes) : null;
    const storeyId = p.host ? cabinetOf(model, p.host.cabinetId).storeyId : p.storeyId;
    const point = host ? { x: 0, y: 0 } : p.point;
    if (!storeyId || !point)
      fail('invalid-params', 'storeyId a point: předmět potřebuje podlaží a bod (nebo host)');
    storeyOf(model, storeyId);
    const it: Item = {
      id: ctx.newId(),
      ifcClass: templateIfcClass(templateOf(r.type.source.template)),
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
      elevation: p.elevation ?? 0,
      params: checkedParams(r.type.source.template, r.type.params, p.params),
    };
    const placed = p.elevation === undefined ? { ...it, elevation: defaultElevation(r.model, it) } : it;
    const out = host ? putInHost(r.model, placed, host, ctx) : putItem(r.model, placed);
    const niche = host && nicheProblem(out, out.items[it.id] as Item);
    if (niche) notes.push(niche);
    return { model: out, created: [it.id], ...(notes.length && { notes }) };
  },
});

/** Výška nového kusu bez zadané výšky: digestoř nad pracovní deskou, jinak výška šablony (0 = podlaha). */
function defaultElevation(m: Model, it: Item): number {
  const t = m.itemTypes[it.typeId];
  const template = t?.source.template ?? 'chair';
  const own = templateOf(template).elevation ?? 0;
  if (template !== 'hood') return own;
  const depth = Number(it.params['depth'] ?? 0);
  return hoodElevation(m, it.storeyId, it.point, it.rotation, depth) ?? own;
}

interface UpdateParams {
  itemId: Id;
  params?: ItemParams;
  point?: Vec2;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  typeId?: Id;
  status?: Status;
  host?: HostParam | null;
}

export const itemUpdate = defineCommand<UpdateParams>({
  name: 'item.update',
  label: 'Upravit předmět',
  description:
    'Změní parametry kusu předmětu (rozměry, počet židlí…; jen tento kus, typ zůstává), polohu, natočení, ' +
    'zrcadlení, výšku nebo stav. typeId přepne kus na jiný typ téže šablony (parametry kusu se ponechají). ' +
    'host = { cabinetId, path } přesune spotřebič do přihrádky skříně (bez path vybere přihrádku sama), ' +
    'null ho z přihrádky uvolní (stojí dál ' +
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
    if (p.host) {
      const notes: string[] = [];
      const type = itemTypeOf(model, next.typeId);
      const h = resolveHost(model, type, p.host, next.point, notes, it.id);
      const { host: _old, ...free } = next;
      const out = h ? putInHost(model, next, h, ctx) : putItem(model, free);
      return { model: out, ...(notes.length && { notes }) };
    }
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
