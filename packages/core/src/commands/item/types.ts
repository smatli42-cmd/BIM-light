// Typy předmětů (návrh volného nábytku 5, základ 21): typ = šablona, výchozí parametry nových kusů, materiály
// podle role a označení. Změna rozměru kusu typ nemění (rozhodnutí uživatele 2026-12-12 „Ano, u kusu“).
import { partUses, usesText } from '../../cabinet/part-uses.ts';
import type { Id } from '../../ids/index.ts';
import { withElectroType } from '../../electro/later-types.ts';
import { electroTypeId } from '../../electro/library-item.ts';
import {
  FUNCTION_RULES,
  ITEM_FUNCTIONS,
  typeFunction,
  typeFunctionFields,
  type ItemFunction,
} from '../../item/functions.ts';
import { dropSymbolBlocks } from '../../item/symbol-block.ts';
import { withProduct } from '../../item/product.ts';
import { followFaces } from '../../item/mount-follow.ts';
import { sourceKey, sourceOf, templateFor, typeTemplate } from '../../item/template-for.ts';
import { ITEM_IFC_CLASSES, type ItemIfcClass, type ItemParams, type ItemType } from '../../item/types.ts';
import type { Seating } from '../../item/seating/index.ts';
import type { Model } from '../../model/types.ts';
import { ensureMaterial } from '../cabinet/shared.ts';
import { refitTables } from '../cabinet/part-refit.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { checkSeated, seatingNotes, SEATING_SCHEMA, withSeating } from './seating.ts';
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

/** Výchozí elektro typ nového typu: typ knihovny `et-<klíč>`, pokud ho projekt má (J4, Rozhodl Code 5). */
function defaultElectro(m: Model, key: string | undefined): Pick<ItemType, 'electroTypeId'> {
  const id = key && electroTypeId(key);
  return id && m.electroTypes[id] ? { electroTypeId: id } : {};
}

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
    ...defaultElectro(m, t.electroKey),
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
  seating?: Seating;
}>({
  name: 'itemType.create',
  label: 'Nový typ předmětu',
  description:
    'Založí typ předmětu (volný nábytek) ze šablony template s výchozími parametry params pro nové kusy. ' +
    'Označení mark se doplní samo (Ž1, S1, P1, L1). Parametry a rozsahy šablon vypíše dotaz item.templates. ' +
    'seating = osazení do desky nábytku (na desku / zapuštěné / pod desku).',
  group: GROUP,
  examples: [{ template: 'table', name: 'Jídelní stůl', params: { width: 1800, chairs: 6 } }],
  params: S.object(
    {
      template: TEMPLATE_SCHEMA,
      name: { type: 'string', description: 'název typu' },
      mark: { type: 'string', description: 'označení typu' },
      params: PARAMS_SCHEMA,
      seating: SEATING_SCHEMA,
    },
    ['template'],
  ),
  run(model, p, ctx) {
    const r = newItemType(model, ctx, p.template, p);
    return { model: putItemType(r.model, withSeating(r.model, r.type, p.seating)), created: [r.type.id] };
  },
});

/** Funkce, elektro typ a upřesnění IFC typu (J4); elektro typ jen u funkce se značkou elektro. */
function withFunction(
  m: Model,
  t: ItemType,
  p: { function?: ItemFunction; electroTypeId?: Id | null; ifcClass?: ItemIfcClass | null },
): ItemType {
  const { electroTypeId: oldElectro, ifcClass: oldIfc, ...rest } = t;
  const fn = p.function ?? typeFunction(t);
  const electro = p.electroTypeId === undefined ? oldElectro : (p.electroTypeId ?? undefined);
  const ifc = p.ifcClass === undefined ? oldIfc : (p.ifcClass ?? undefined);
  if (electro && !m.electroTypes[electro])
    fail('not-found', `Elektro typ ${electro} neexistuje (electroType.list)`);
  if (p.electroTypeId && !FUNCTION_RULES[fn].electro)
    fail(
      'invalid-params',
      `electroTypeId: funkce ${FUNCTION_RULES[fn].label} nemá elektro značku (jen el. přístroj)`,
    );
  return {
    ...rest,
    function: fn,
    ...(ifc && { ifcClass: ifc }),
    ...(electro && FUNCTION_RULES[fn].electro && { electroTypeId: electro }),
  };
}

export const itemTypeUpdate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  params?: ItemParams;
  materials?: Record<string, Id | null>;
  function?: ItemFunction;
  electroTypeId?: Id | null;
  ifcClass?: ItemIfcClass | null;
  seating?: Seating | null;
  maker?: string;
  code?: string;
  description?: string;
}>({
  name: 'itemType.update',
  label: 'Upravit typ předmětu',
  description:
    'Změní název, označení, výchozí parametry (jen pro nové kusy – vložené kusy si nesou vlastní) nebo ' +
    'materiály rolí typu předmětu (role vypíše item.templates; null = bez materiálu). Úchytka čel skříně bere ' +
    'míry z typu – změna params platí pro všechna čela s tímto typem. J4: function (nábytek, spotřebič, el. ' +
    'přístroj, zařizovací předmět, kování, doplněk – určuje IFC třídu a výkaz, item.functions), electroTypeId ' +
    '(el. přístroj: typ z electroType.list → značka ve stylu Elektro a řádek legendy; null = bez) a ifcClass ' +
    '(upřesnění IFC třídy; null = podle funkce). Funkce bez elektro značky elektro typ zruší. ' +
    'seating = osazení do desky nábytku (umyvadlo, dřez, varná deska): { kind: "top" } na desku, ' +
    '{ kind: "recessed", above } zapuštěné, { kind: "under" } pod desku, null = výchozí šablony; přepočte otvory ' +
    'a výšku všech kusů typu (jen jeden kus: item.update › seating) a v notes upozorní na náraz do dílců skříňky. ' +
    'maker, code a description = výrobek do výpisu zařizovacích předmětů a do IFC; prázdné description = popis ' +
    'složený z druhu a měr.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název typu' },
      mark: { type: 'string', description: 'označení typu' },
      params: PARAMS_SCHEMA,
      materials: { type: 'object', description: 'role → id materiálu nebo null' },
      function: S.enumOf(ITEM_FUNCTIONS, 'funkce typu (item.functions)'),
      electroTypeId: {
        oneOf: [S.id, { type: 'null' }],
        description: 'elektro typ (el. přístroj); null = bez',
      },
      ifcClass: {
        oneOf: [S.enumOf(ITEM_IFC_CLASSES, 'třída IFC'), { type: 'null' }],
        description: 'upřesnění IFC',
      },
      seating: { oneOf: [SEATING_SCHEMA, { type: 'null' }], description: 'osazení; null = výchozí' },
      maker: { type: 'string', description: 'výrobce; prázdné = nevyplněný' },
      code: { type: 'string', description: 'kód výrobku; prázdné = nevyplněný' },
      description: { type: 'string', description: 'popis do výpisu; prázdné = složí se sám' },
    },
    ['typeId'],
  ),
  run(input, p) {
    const model = p.electroTypeId ? withElectroType(input, p.electroTypeId) : input;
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
    const product = Object.fromEntries(
      (['maker', 'code', 'description'] as const).flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])),
    );
    const made = Object.keys(product).length ? withProduct(next, product) : next;
    const out = putItemType(model, withSeating(model, withFunction(model, made, p), p.seating));
    // Podnož stolu bere pevné míry z typu – stůl se na ni srovná.
    const refit = p.params ? refitTables(out, [t.id]) : { model: out, notes: [] };
    if (p.seating === undefined)
      return { model: refit.model, ...(refit.notes.length && { notes: refit.notes }) };
    checkSeated(out, (it) => it.typeId === t.id);
    const ids = Object.values(out.items).flatMap((it) => (it.typeId === t.id ? [it.id] : []));
    const notes = seatingNotes(followFaces(model, out), ids);
    return { model: out, ...(notes.length && { notes }) };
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
    const uses = partUses(model, [typeId]);
    const fronts = uses.filter((u) => u.mount === 'front').length;
    if (fronts)
      fail('invalid-params', `Typ je úchytka čel ${fronts} skříní – nejdřív jim nastav jinou úchytku`);
    if (uses.length)
      fail(
        'invalid-params',
        `Typ používá ${usesText(uses)} – nejdřív jim vyber jinou podnož, podpěru nebo čalounění`,
      );
    const { [typeId]: _gone, ...rest } = model.itemTypes;
    return { model: dropSymbolBlocks({ ...model, itemTypes: rest }, typeId) };
  },
});
