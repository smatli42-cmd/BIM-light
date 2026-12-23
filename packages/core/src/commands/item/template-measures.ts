// Míry a vzorce vlastní šablony po jedné (navrh-p2b-sablony 6.1, PS6): přidat a upravit míru (přejmenování projde
// všechny vzorce), odebrat nepoužitou, zapsat vzorec na cestu a udělat z hodnoty novou míru.
import type { Id } from '../../ids/index.ts';
import type { CustomTemplate, CustomTemplateDef } from '../../item-template/custom-types.ts';
import { evaluateDraft } from '../../item-template/edit/draft-eval.ts';
import { formulaProblem, formulaValue } from '../../item-template/edit/formula-problem.ts';
import { renameKey, useText } from '../../item-template/edit/map-formulas.ts';
import { formulaAt, parsePath, withFormula } from '../../item-template/edit/paths.ts';
import { takesOf } from '../../item-template/furniture-part.ts';
import { nameProblem } from '../../item-template/formula/names.ts';
import { MEASURE_UNITS, type MeasureUnit, type ParamDef } from '../../item-template/measures.ts';
import type { Item, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate, FORMULA, KEY, saveDraft, withoutNull } from './template-edit.ts';
import { typesUsing } from './template-refit.ts';
import { templateOfModel } from './template.ts';

const PATH: JsonSchema = {
  type: 'string',
  description:
    'cesta: parts.<id dílu>.x|y|z|dx|dy|dz|when, parts.<id>.repeat.count|dx|dy|dz, parts.<id>.shape.r ' +
    '(zaoblení), derived.<jméno>, checks[<pořadí>].formula; místo parts.<id> jde i parts[<pořadí>] z chyby',
};
const limit = (what: string): JsonSchema => ({
  oneOf: [{ type: 'number' }, { type: 'null' }],
  description: `${what}; null = zruší`,
});

interface MeasurePatch {
  readonly newKey?: string;
  readonly label?: string;
  readonly unit?: MeasureUnit;
  readonly default?: number | string;
  readonly min?: number | null;
  readonly max?: number | null;
  readonly step?: number | null;
  readonly options?: string[] | null;
}

/** Výchozí nová míra podle jednotky. */
const fresh = (key: string, unit: MeasureUnit): ParamDef => ({
  key,
  label: `${key.charAt(0).toUpperCase()}${key.slice(1).replaceAll('_', ' ')}`,
  unit,
  default: unit === 'ano/ne' || unit === 'ks' ? 1 : unit === '°' ? 0 : 100,
});

/** Míra po změně jednotky: ano/ne nemá meze ani krok, výchozí 0 nebo 1. */
function forUnit(p: ParamDef): ParamDef {
  if (p.unit !== 'ano/ne') return p;
  const { min: _a, max: _b, step: _c, options: _d, ...rest } = p;
  return { ...rest, default: rest.default === 0 ? 0 : 1 };
}

/** Kusy a typy s hodnotou přejmenované míry pod novým jménem (jinak by se vrátila na výchozí). */
function movedValues(m: Model, t: CustomTemplate, from: string, to: string): Model {
  const ids = new Set(typesUsing(m, t.id).map((x) => x.id));
  const move = <T extends Item | ItemType>(o: T): T => {
    if (!(from in o.params)) return o;
    return {
      ...o,
      params: Object.fromEntries(Object.entries(o.params).map(([k, v]) => [k === from ? to : k, v])),
    };
  };
  const each = <T extends Item | ItemType>(all: Readonly<Record<Id, T>>, own: (o: T) => boolean) =>
    Object.fromEntries(Object.entries(all).map(([id, o]) => [id, own(o) ? move(o) : o]));
  return {
    ...m,
    itemTypes: each(m.itemTypes, (x) => ids.has(x.id)),
    items: each(m.items, (x) => ids.has(x.typeId)),
  };
}

function setMeasure(model: Model, id: Id, key: string, patch: MeasurePatch): CommandResult {
  const t = templateOfModel(model, id);
  const old = t.params.find((p) => p.key === key);
  const { newKey, ...rest } = patch;
  const base = old ?? fresh(key, rest.unit ?? 'mm');
  const to = newKey?.trim() || key;
  const next = forUnit(withoutNull({ ...base, ...rest, key: to }) as ParamDef);
  if (!old) return saveDraft(model, t, { ...t, params: [...t.params, next] });
  const params = t.params.map((p) => (p.key === key ? next : p));
  // Bez zapsaného `takes` se převzatá míra pozná podle názvu – přejmenování vazbu na nábytek nesmí ztratit.
  const named = t.takes ? {} : takesOf(t);
  const renamed = to !== key || next.label !== base.label;
  const pinned = renamed && Object.values(named).includes(key) ? { takes: named } : {};
  if (to === key) return saveDraft(model, t, { ...t, ...pinned, params });
  const bad = nameProblem(to) ?? (isTaken(t, to) ? `jméno „${to}“ už má jiná míra nebo vztah` : null);
  if (bad) fail('invalid-params', `newKey: ${bad}`);
  return saveDraft(movedValues(model, t, key, to), t, renameKey({ ...t, ...pinned, params }, key, to));
}

const isTaken = (d: CustomTemplateDef, key: string) =>
  d.params.some((p) => p.key === key) || (d.derived ?? []).some((x) => x.key === key);

export const itemTemplateSetParam = defineCommand<{ id: Id; key: string } & MeasurePatch>({
  name: 'itemTemplate.setParam',
  label: 'Míra šablony',
  description:
    'Přidá míru vlastní šablony (nové jméno key), nebo změní zadaná pole existující: newKey (jméno ve vzorcích – ' +
    'přepíše se ve všech vzorcích), label (název), unit, default (výchozí), min, max, step (krok), options (volby). ' +
    'Kusy se přepočítají, hodnota mimo nový rozsah se upraví a ohlásí.',
  group: GROUP,
  examples: [
    { id: 'TEMPLATE_ID', key: 'šířka', default: 1400 },
    { id: 'TEMPLATE_ID', key: 'odsazení', label: 'Odsazení nohou', default: 30, min: 0, max: 100, step: 5 },
  ],
  params: S.object(
    {
      id: S.id,
      key: KEY,
      newKey: { type: 'string', description: 'nové jméno ve vzorcích' },
      label: { type: 'string', description: 'název míry' },
      unit: S.enumOf(MEASURE_UNITS, 'jednotka'),
      default: {
        oneOf: [{ type: 'number' }, { type: 'string' }],
        description: 'výchozí hodnota (ano/ne = 1/0)',
      },
      min: limit('nejmenší hodnota'),
      max: limit('největší hodnota'),
      step: limit('krok'),
      options: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }],
        description: 'volby (texty); null = zruší',
      },
    },
    ['id', 'key'],
  ),
  run: (model, { id, key, ...patch }) => setMeasure(model, id, key.trim(), patch),
});

export const itemTemplateRemoveParam = defineCommand<{ id: Id; key: string }>({
  name: 'itemTemplate.removeParam',
  label: 'Odebrat míru šablony',
  description:
    'Odebere míru vlastní šablony; míru, kterou používá vzorec dílu, vztahu nebo kontroly, odebrat nejde.',
  group: GROUP,
  params: S.object({ id: S.id, key: KEY }, ['id', 'key']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      if (!t.params.some((x) => x.key === p.key)) fail('not-found', `Míra ${p.key} v šabloně není`);
      const used = useText(t, p.key);
      if (used) fail('invalid-params', `Míru ${p.key} používá: ${used} – nejdřív uprav vzorce`);
      return { ...t, params: t.params.filter((x) => x.key !== p.key) };
    }),
});

export const itemTemplateSetFormula = defineCommand<{
  id: Id;
  path: string;
  formula: string | number | null;
}>({
  name: 'itemTemplate.setFormula',
  label: 'Vzorec šablony',
  description:
    'Zapíše jeden vzorec vlastní šablony na cestu path (stejná jako v chybách itemTemplate.evaluate). null zruší ' +
    'nepovinné pole (when = kreslí se vždy, krok opakování). Neznámá míra vrátí návrh opravy a nic se nezmění.',
  group: GROUP,
  examples: [
    { id: 'TEMPLATE_ID', path: 'parts.p.dx', formula: 'šířka - 2*(30 + noha)' },
    { id: 'TEMPLATE_ID', path: 'derived.z_police', formula: 120 },
  ],
  params: S.object({ id: S.id, path: PATH, formula: { oneOf: [FORMULA, { type: 'null' }] } }, [
    'id',
    'path',
    'formula',
  ]),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const at = parsePath(t, p.path) ?? fail('invalid-params', `path: cesta ${p.path} v šabloně není`);
      const bad = p.formula === null ? null : formulaProblem(t, p.formula, at);
      if (bad) fail('invalid-params', `${p.path}: ${bad.message}`);
      return withFormula(t, at, typeof p.formula === 'string' ? p.formula.trim() : p.formula);
    }),
});

export const itemTemplateMeasureFrom = defineCommand<{ id: Id; path: string; key: string; label?: string }>({
  name: 'itemTemplate.measureFrom',
  label: 'Nová míra z hodnoty',
  description:
    'Založí novou míru key z hodnoty vzorce na cestě path (výchozí = dnešní hodnota v mm) a do vzorce dosadí její ' +
    'jméno – z pevného čísla dílu se stane míra, kterou jde měnit u kusu.',
  group: GROUP,
  examples: [{ id: 'TEMPLATE_ID', path: 'parts.n.x', key: 'odsazení', label: 'Odsazení nohou' }],
  params: S.object({ id: S.id, path: PATH, key: KEY, label: { type: 'string', description: 'název míry' } }, [
    'id',
    'path',
    'key',
  ]),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const at = parsePath(t, p.path) ?? fail('invalid-params', `path: cesta ${p.path} v šabloně není`);
      const key = p.key.trim();
      const bad = nameProblem(key) ?? (isTaken(t, key) ? `jméno „${key}“ už má jiná míra nebo vztah` : null);
      if (bad) fail('invalid-params', `key: ${bad}`);
      const v = formulaValue(formulaAt(t, at) ?? 0, evaluateDraft(t, {}, model.profiles).values);
      if (typeof v !== 'number') return fail('invalid-params', `path: vzorec ${p.path} nedává číslo`);
      const label = p.label?.trim() || fresh(key, 'mm').label;
      const measure: ParamDef = { key, label, unit: 'mm', default: Math.round(v * 10) / 10 };
      return withFormula({ ...t, params: [...t.params, measure] }, at, key);
    }),
});

export const TEMPLATE_MEASURE_COMMANDS = [
  itemTemplateSetParam,
  itemTemplateRemoveParam,
  itemTemplateSetFormula,
  itemTemplateMeasureFrom,
];
