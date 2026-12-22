// Příkazy typů popisek (docs/navrh-editor-popisek.md, kap. 6): jedna věta uživatele = jeden příkaz. Změna typu
// se projeví u všech popisek, které ho používají, na všech výkresech; jedna změna = jeden krok Zpět.
import type { DraftItem } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import { builtinLabelType } from '../../label/builtin.ts';
import { defaultLabelType, labelTypesFor, labelTypesOf } from '../../label/registry.ts';
import { LABEL_TARGETS, type LabelTarget, type LabelType } from '../../label/types.ts';
import { labelTargetOf, labelTypeUsage } from '../../label/usage.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withFields } from './fields.ts';
import { TYPE_FIELDS, type TypeFields } from './schema.ts';
import { freeLabelName, labelTypeOf, putLabelType, withTypes } from './store.ts';

const GROUP = 'Popisky';
const TYPE_ID = { ...S.id, description: 'typ popisky z labelType.list' };
const LABEL_IDS = { type: 'array', items: S.id, minItems: 1, description: 'popisky (label.list)' } as const;
const TARGET = S.enumOf(LABEL_TARGETS, 'druh prvku: furniture = nábytek (skříně a předměty)');

/** Kolik popisek typ mění a kolik popisek téhož druhu má jiný typ (AI to má uživateli říct). */
function impact(m: Model, t: LabelType) {
  const changed = labelTypeUsage(m, t.id).labelIds.length;
  const all = Object.values(m.drafts).filter((d) => labelTargetOf(d) === t.target).length;
  return { typeId: t.id, changedLabels: changed, otherTypeLabels: all - changed };
}

const create = defineCommand<TypeFields & { target?: LabelTarget }>({
  name: 'labelType.create',
  label: 'Nový typ popisky',
  description:
    'Vytvoří typ popisky prvků (kolečko, rámeček, text na čáře…) a vrátí jeho id. rows = řádky z polí výkazu a ' +
    'pevného textu; nezadané vlastnosti jsou jako u typu „Kolečko“, bez name „Nový typ“. Typ dostane popiska přes label.setType, ' +
    'nebo se nastaví jako výchozí (labelType.setDefault).',
  group: GROUP,
  params: S.object({ target: TARGET, ...TYPE_FIELDS }, []),
  examples: [{ name: 'Rámeček s rozměrem', shape: 'rect', rows: ['{Označení}', '{Šířka} × {Hloubka}'] }],
  run(model, { target = 'furniture', ...p }, ctx) {
    const base = builtinLabelType('label-furniture-circle') as LabelType;
    const name = freeLabelName(model, target, 'Nový typ');
    const t = withFields({ ...base, target, id: ctx.newId(), name }, p);
    return { model: putLabelType(model, t), created: [t.id] };
  },
});

const update = defineCommand<TypeFields & { typeId?: Id; target?: LabelTarget }>({
  name: 'labelType.update',
  label: 'Upravit typ popisky',
  description:
    'Změní typ popisky (jen zadaná pole) u všech popisek, které ho používají, na všech výkresech. Bez typeId ' +
    'výchozí typ druhu target. „U nábytku ukaž označení a pod ním šířku × hloubku“ = { target: "furniture", rows: ' +
    '["{Označení}", "{Šířka} × {Hloubka}"] }; „menší kolečka“ = { target: "furniture", size: 6 } (písmo ve ' +
    'stejném poměru). output: changedLabels = kolik popisek se změnilo, otherTypeLabels = kolik má jiný typ – ' +
    'řekni to uživateli.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID, target: TARGET, ...TYPE_FIELDS }, []),
  examples: [
    { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'] },
    { target: 'furniture', size: 6 },
  ],
  run(model, { typeId, target, ...p }) {
    if (!typeId && !target) fail('invalid-params', 'Zadej typeId, nebo target (výchozí typ druhu)');
    const t = typeId ? labelTypeOf(model, typeId) : defaultLabelType(model.display, target as LabelTarget);
    if (target && t.target !== target) fail('invalid-params', 'Druh prvku se u typu popisky nemění');
    if (!Object.keys(p).length) fail('invalid-params', 'Není co měnit');
    const m = putLabelType(model, withFields(t, p));
    return { model: m, output: impact(m, t) };
  },
});

const duplicate = defineCommand<{ typeId: Id; name?: string; labelIds?: Id[] }>({
  name: 'labelType.duplicate',
  label: 'Duplikovat typ popisky',
  description:
    'Vytvoří kopii typu popisky pod novým názvem (bez name „název (2)“) a vrátí její id. labelIds = popisky, ' +
    'které kopii rovnou dostanou (jiný vzhled jen u nich).',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID, name: TYPE_FIELDS.name, labelIds: LABEL_IDS }, ['typeId']),
  run(model, p, ctx) {
    const t = labelTypeOf(model, p.typeId);
    const name = p.name?.trim() || freeLabelName(model, t.target, t.name);
    const copy = { ...t, id: ctx.newId(), name };
    const m = putLabelType(model, copy);
    const given = (p.labelIds ?? []).map((id) => {
      const d = m.drafts[id];
      return d && labelTargetOf(d) === t.target ? d : fail('not-found', `Popiska prvku ${id} neexistuje`);
    });
    if (given.some((d) => d.locked)) fail('lock-violation', 'Popiska je zamčená');
    const drafts = Object.fromEntries(given.map((d) => [d.id, withLabelType(d, copy.id)]));
    return { model: { ...m, drafts: { ...m.drafts, ...drafts } }, created: [copy.id] };
  },
});

/** Popisky s vlastním typem `from` dostanou `to`; null = podle výchozího typu. */
function retype(m: Model, from: Id, to: Id | null): Model {
  const own = Object.values(m.drafts).filter(
    (d) => d.shape.kind === 'label' && d.shape.link?.typeId === from,
  );
  if (!own.length) return m;
  const next = own.map((d) => [d.id, withLabelType(d, to)] as const);
  return { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next) } };
}

/** Popiska s vlastním typem; null = výchozí typ projektu. */
export function withLabelType(d: DraftItem, typeId: Id | null): DraftItem {
  if (d.shape.kind !== 'label' || !d.shape.link) return d;
  const link = { elementId: d.shape.link.elementId, ...(typeId && { typeId }) };
  return { ...d, shape: { ...d.shape, link } };
}

const remove = defineCommand<{ typeId: Id; replaceWith?: Id }>({
  name: 'labelType.delete',
  label: 'Smazat typ popisky',
  description:
    'Smaže typ popisky. Používají-li ho popisky, je nutná náhrada replaceWith (typ stejného druhu prvku). ' +
    'Smazaný výchozí typ nahradí náhrada, jinak první zbylý. Poslední typ druhu smazat nejde.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID, replaceWith: TYPE_ID }, ['typeId']),
  run(model, p) {
    const t = labelTypeOf(model, p.typeId);
    const rest = labelTypesFor(model.display, t.target).filter((x) => x.id !== t.id);
    if (!rest.length) fail('invalid', `„${t.name}“ je poslední typ popisky tohoto druhu, smazat nejde`);
    const count = labelTypeUsage(model, t.id).labelIds.length;
    if (count && !p.replaceWith)
      fail('invalid', `Typ „${t.name}“ používá ${count} popisek; zadej, který typ dostanou (replaceWith)`);
    const to = p.replaceWith
      ? (rest.find((x) => x.id === p.replaceWith) ?? fail('invalid', 'Náhrada musí být jiný typ téhož druhu'))
      : (rest[0] as LabelType);
    const wasDefault = defaultLabelType(model.display, t.target).id === t.id;
    const { [t.id]: _gone, ...types } = labelTypesOf(model.display);
    const m = withTypes(retype(model, t.id, to.id), types);
    if (!wasDefault) return { model: m };
    const labelDefaults = { ...m.display.labelDefaults, [t.target]: to.id };
    return { model: { ...m, display: { ...m.display, labelDefaults } } };
  },
});

const reset = defineCommand<{ typeId: Id }>({
  name: 'labelType.reset',
  label: 'Vrátit typ popisky do výchozího stavu',
  description: 'Vrátí vestavěný typ popisky (Kolečko, Kolečko a rozměr, Text s čarou) do podoby z programu.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID }, ['typeId']),
  run(model, p) {
    labelTypeOf(model, p.typeId);
    // Vestavěný název mohl mezitím dostat jiný typ.
    const t = builtinLabelType(p.typeId) ?? fail('invalid', 'Vlastní typ popisky nemá výchozí podobu');
    return { model: putLabelType(model, { ...t, name: freeLabelName(model, t.target, t.name, t.id) }) };
  },
});

const setDefault = defineCommand<{ typeId: Id }>({
  name: 'labelType.setDefault',
  label: 'Nastavit výchozí typ popisky',
  description:
    'Nastaví typ jako výchozí pro jeho druh prvku. Dostanou ho nové popisky i všechny, které nemají vlastní typ.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID }, ['typeId']),
  run(model, p) {
    const t = labelTypeOf(model, p.typeId);
    const labelDefaults = { ...model.display.labelDefaults, [t.target]: t.id };
    const m = { ...model, display: { ...model.display, labelDefaults } };
    return { model: m, output: impact(m, t) };
  },
});

export const LABEL_TYPE_COMMANDS = [create, update, duplicate, remove, reset, setDefault] as const;
