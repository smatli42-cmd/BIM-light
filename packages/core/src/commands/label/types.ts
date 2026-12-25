// Příkazy typů popisek (docs/navrh-editor-popisek.md, kap. 6): jedna věta uživatele = jeden příkaz. Změna typu
// se projeví u všech popisek, které ho používají, na všech výkresech; jedna změna = jeden krok Zpět.
import { isFootingLabel } from '../../footing/label-place.ts';
import { footingSpotOf } from '../../label/registry.ts';
import type { Id } from '../../ids/index.ts';
import { builtinLabelType, NEW_TYPE_BASE } from '../../label/builtin.ts';
import { defaultLabelType, defaultSpotsOf, labelTypesFor, labelTypesOf } from '../../label/registry.ts';
import { LABEL_TARGETS, type LabelSpot, type LabelTarget, type LabelType } from '../../label/types.ts';
import { labelTargetOf, labelTypeUsage } from '../../label/usage.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withFields } from './fields.ts';
import {
  labeledOpenings,
  PLACE,
  retypeOpenings,
  setOpeningType,
  spotOf,
  type PlaceParam,
} from './opening-type.ts';
import { setPieceType, setSpotType, withLabelType } from './piece-type.ts';
import { TYPE_FIELDS, type TypeFields } from './schema.ts';
import { freeLabelName, labelTypeOf, putLabelType, withTypes } from './store.ts';
import { retypeWallTags, selectedWallTags, setWallTagType } from './wall-type.ts';

const GROUP = 'Popisky';
const TYPE_ID = { ...S.id, description: 'typ popisky z labelType.list' };
const LABEL_IDS = { type: 'array', items: S.id, minItems: 1, description: 'popisky (label.list)' } as const;
const TARGET = S.enumOf(
  LABEL_TARGETS,
  'druh prvku: furniture = nábytek (skříně a předměty), window = okna, door = dveře, wall = stěny (značka typu)',
);

/** Kolik popisek typ mění a kolik popisek téhož druhu má jiný typ (AI to má uživateli říct). */
function impact(m: Model, t: LabelType) {
  const { count, hidden } = labelTypeUsage(m, t.id);
  const others = labelTypesFor(m.display, t.target).filter((x) => x.id !== t.id);
  const otherTypeLabels = others.reduce((n, x) => n + labelTypeUsage(m, x.id).count, 0);
  return { typeId: t.id, changedLabels: count, otherTypeLabels, ...(hidden && { hiddenLabels: hidden }) };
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
    const base = builtinLabelType(NEW_TYPE_BASE[target]) as LabelType;
    const name = freeLabelName(model, target, 'Nový typ');
    const t = withFields({ ...base, target, id: ctx.newId(), name }, p);
    return { model: putLabelType(model, t), created: [t.id] };
  },
});

const update = defineCommand<TypeFields & { typeId?: Id; target?: LabelTarget; place?: PlaceParam }>({
  name: 'labelType.update',
  label: 'Upravit typ popisky',
  description:
    'Změní typ popisky (jen zadaná pole) u všech popisek, které ho používají, na všech výkresech. Bez typeId ' +
    'výchozí typ druhu target (dveře mají dva: place axis = šířka / výška v ose, tag = kolečko D01). „U nábytku ukaž označení a pod ním šířku × hloubku“ = { target: "furniture", rows: ' +
    '["{Označení}", "{Šířka} × {Hloubka}"] }; „menší kolečka“ = { target: "furniture", size: 6 } (písmo ve ' +
    'stejném poměru). output: changedLabels = kolik popisek se změnilo, otherTypeLabels = kolik má jiný typ – ' +
    'řekni to uživateli; hiddenLabels = kolik jich styly pohledů nekreslí.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID, target: TARGET, place: PLACE, ...TYPE_FIELDS }, []),
  examples: [
    { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'] },
    { target: 'door', rows: ['{Označení}', '{Průchod} / {Výška otvoru}'] },
    { target: 'furniture', size: 6 },
  ],
  run(model, { typeId, target, place, ...p }) {
    if (!typeId && !target) fail('invalid-params', 'Zadej typeId, nebo target (výchozí typ druhu)');
    const t = typeId
      ? labelTypeOf(model, typeId)
      : defaultLabelType(model.display, spotOf(target as LabelTarget, place));
    if (target && t.target !== target) fail('invalid-params', 'Druh prvku se u typu popisky nemění');
    if (!Object.keys(p).length) fail('invalid-params', 'Není co měnit');
    const m = putLabelType(model, withFields(t, p));
    return { model: m, output: impact(m, t) };
  },
});

const duplicate = defineCommand<{
  typeId: Id;
  name?: string;
  labelIds?: Id[];
  elementIds?: Id[];
  place?: PlaceParam;
}>({
  name: 'labelType.duplicate',
  label: 'Duplikovat typ popisky',
  description:
    'Vytvoří kopii typu popisky pod novým názvem (bez name „název (2)“) a vrátí její id. labelIds = popisky, ' +
    'jejichž prvky kopii rovnou dostanou, na všech výkresech (jiný vzhled jen u nich); okna, dveře a stěny ' +
    'se značkou zadej v elementIds, u dveří s place.',
  group: GROUP,
  params: S.object(
    {
      typeId: TYPE_ID,
      name: TYPE_FIELDS.name,
      labelIds: LABEL_IDS,
      elementIds: { type: 'array', items: S.id, minItems: 1, description: 'okna, dveře nebo stěny' },
      place: PLACE,
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const t = labelTypeOf(model, p.typeId);
    const name = p.name?.trim() || freeLabelName(model, t.target, t.name);
    const copy = { ...t, id: ctx.newId(), name };
    const m = putLabelType(model, copy);
    const given = p.elementIds ?? [];
    const labels = p.labelIds ?? [];
    const tags = selectedWallTags(m, [...labels, ...given]);
    // Základ má popisek víc, kopii dostane jen vybraná.
    const spots = labels.flatMap((id) => {
      const d = m.drafts[id];
      return d && isFootingLabel(d) && t.target === 'footing' ? [d] : [];
    });
    const onFooting = new Set(spots.map((d) => d.id));
    const pieces = labels
      .filter((id) => !m.wallTags[id] && !onFooting.has(id))
      .map((id) => {
        const d = m.drafts[id];
        return d?.shape.kind === 'label' && d.shape.link && labelTargetOf(d) === t.target
          ? d.shape.link.elementId
          : fail('not-found', `Popiska prvku ${id} neexistuje`);
      });
    const openings = labeledOpenings(m, given);
    const known = new Set([...openings.map((o) => o.id), ...tags.map((x) => x.wallId)]);
    if (given.some((id) => !known.has(id))) fail('not-found', 'V elementIds smí být jen okna, dveře a stěny');
    const own = setOpeningType(
      setPieceType(setSpotType(m, spots, copy.id), pieces, copy.id),
      openings,
      p.place,
      copy.id,
    );
    return { model: setWallTagType(own, tags, copy.id), created: [copy.id] };
  },
});

/** Popisky s vlastním typem `from` dostanou `to`; null = podle výchozího typu. */
function retype(m: Model, from: Id, to: (spot: LabelSpot) => Id | null): Model {
  const next = Object.values(m.drafts).flatMap((d) => {
    const link = d.shape.kind === 'label' ? d.shape.link : undefined;
    return link?.typeId === from ? [[d.id, withLabelType(d, to(link.spot ?? 'furniture'))] as const] : [];
  });
  if (!next.length) return m;
  return { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next) } };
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
    const use = labelTypeUsage(model, t.id);
    const count = use.count + use.hidden;
    if (count && !p.replaceWith)
      fail('invalid', `Typ „${t.name}“ používá ${count} popisek; zadej, který typ dostanou (replaceWith)`);
    const to = p.replaceWith
      ? (rest.find((x) => x.id === p.replaceWith) ?? fail('invalid', 'Náhrada musí být jiný typ téhož druhu'))
      : (rest[0] as LabelType);
    const spots = defaultSpotsOf(model.display, t);
    const { [t.id]: _gone, ...types } = labelTypesOf(model.display);
    // Náhrada výchozím typem místa = popisky dál sledují výchozí typ, vlastní nemají.
    const own = (spot: LabelSpot) =>
      spots.includes(spot) || defaultLabelType(model.display, spot).id === to.id ? null : to.id;
    const tagged = retypeWallTags(retype(model, t.id, own), t.id, own('wall'));
    const m = withTypes(retypeOpenings(tagged, t.id, own), types);
    if (!spots.length) return { model: m };
    const labelDefaults = { ...m.display.labelDefaults, ...Object.fromEntries(spots.map((x) => [x, to.id])) };
    return { model: { ...m, display: { ...m.display, labelDefaults } } };
  },
});

const reset = defineCommand<{ typeId: Id }>({
  name: 'labelType.reset',
  label: 'Vrátit typ popisky do výchozího stavu',
  description:
    'Vrátí vestavěný typ popisky (Kolečko, Kolečko a rozměr, Text s čarou, Šířka / výška, Značka typu) do podoby z programu.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID }, ['typeId']),
  run(model, p) {
    labelTypeOf(model, p.typeId);
    // Vestavěný název mohl mezitím dostat jiný typ.
    const t = builtinLabelType(p.typeId) ?? fail('invalid', 'Vlastní typ popisky nemá výchozí podobu');
    return { model: putLabelType(model, { ...t, name: freeLabelName(model, t.target, t.name, t.id) }) };
  },
});

const setDefault = defineCommand<{ typeId: Id; place?: PlaceParam }>({
  name: 'labelType.setDefault',
  label: 'Nastavit výchozí typ popisky',
  description:
    'Nastaví typ jako výchozí pro jeho druh prvku. Dostanou ho nové popisky i všechny, které nemají vlastní typ. ' +
    'Dveře mají výchozí typy dva: place axis (v ose dveří, výchozí) a tag (kolečko s označením). Základ má tři ' +
    '(popis, výšky, zemnicí pásek), místo se pozná podle polí typu.',
  group: GROUP,
  params: S.object({ typeId: TYPE_ID, place: PLACE }, ['typeId']),
  run(model, p) {
    const t = labelTypeOf(model, p.typeId);
    const spot = t.target === 'footing' ? footingSpotOf(t) : spotOf(t.target, p.place);
    const labelDefaults = { ...model.display.labelDefaults, [spot]: t.id };
    const m = { ...model, display: { ...model.display, labelDefaults } };
    return { model: m, output: impact(m, t) };
  },
});

export const LABEL_TYPE_COMMANDS = [create, update, duplicate, remove, reset, setDefault] as const;
