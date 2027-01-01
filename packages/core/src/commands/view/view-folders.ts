// Seznam uložených pohledů (návrh šablon a pohledů 3.2): složky a hromadné změny více pohledů jedním krokem
// Zpět. Nové pravidlo grafiky pro pravidla pohledu (rule.create; editor pravidel je NZ8).
import type { Id } from '../../ids/index.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { withHatchOfEffect } from '../../hatch/project.ts';
import { isRuleCategory, RULE_CATEGORIES } from '../../rules/rule-categories.ts';
import { EFFECT_SCHEMA } from '../../style/package-schema.ts';
import { ELEMENT_PARTS, RULE_PROPERTIES } from '../../style/conditions.ts';
import type { GraphicEffect, Predicate, Rule } from '../../style/types.ts';
import { likeStyle, unlocked, withStyle } from '../../view/by-style.ts';
import { viewDiff } from '../../view/diff.ts';
import { fileByName } from '../view-folder/place.ts';
import { styleOf, viewOf } from '../lookup.ts';
import { ruleDelete } from './rule-delete.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const VIEW_IDS: JsonSchema = { type: 'array', items: S.id, minItems: 1, description: 'id uložených pohledů' };
const FOLDER: JsonSchema = { type: 'string', description: 'složka v Obsah › Pohledy; prázdná = bez složky' };

export const viewSetFolder = defineCommand<{ viewIds: Id[]; folder: string }>({
  name: 'view.setFolder',
  label: 'Složka pohledu',
  description:
    'Přesune uložené půdorysy a situace do složky podle názvu (např. „Půdorysy DSP“; když není, založí se); ' +
    'prázdná = bez složky. Ostatní druhy pohledů a pořadí: viewFolder.place.',
  group: 'Zobrazení',
  params: S.object({ viewIds: VIEW_IDS, folder: FOLDER }, ['viewIds', 'folder']),
  run(model, p, ctx) {
    for (const id of p.viewIds) viewOf(model, id);
    return { model: fileByName(model, p.viewIds, p.folder, ctx.newId) };
  },
});

export const viewSetMany = defineCommand<{
  viewIds: Id[];
  styleId?: Id;
  scale?: number;
  folder?: string;
  locked?: boolean;
  reset?: boolean;
}>({
  name: 'view.setMany',
  label: 'Upravit vybrané pohledy',
  description:
    'Hromadně změní vybraným pohledům styl (místní úpravy zůstanou u původního stylu jako u view.setStyle), měřítko, složku nebo ' +
    'zámek; reset vrátí všechny úpravy k stylu. Zamknout jde jen pohled bez úprav (jinak reset: true, nebo ' +
    'view.setLock s onConflict). Jeden krok Zpět.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewIds: VIEW_IDS,
      styleId: S.id,
      scale: S.number('jmenovatel měřítka', { exclusiveMinimum: 0 }),
      folder: FOLDER,
      locked: { type: 'boolean' },
      reset: { type: 'boolean', description: 'vrátit všechny úpravy pohledů k stylu (před zamčením)' },
    },
    ['viewIds'],
  ),
  run(model, p, ctx) {
    if (p.styleId) styleOf(model, p.styleId);
    let m = model;
    for (const id of p.viewIds) {
      let v = viewOf(m, id);
      if (p.styleId && p.styleId !== v.styleId)
        v = {
          ...withStyle(v, p.styleId),
          layerCombinationId: null,
          phaseFilterId: null,
          activeAnnotationLayerId: null,
        };
      if (p.reset) v = likeStyle(v);
      if (p.scale !== undefined) v = { ...v, scale: p.scale };
      if (p.locked !== undefined) {
        if (p.locked && !v.saved) fail('invalid', 'Zamknout jde jen uložený pohled');
        if (p.locked && viewDiff(m.display, v).length)
          fail('invalid', `Pohled ${v.name} má úpravy oproti sadě – použij view.setLock s onConflict`);
        // Zamčený pohled sleduje styl přesně: zbytky úprav shodných se stylem se zahodí (jako view.setLock).
        v = p.locked ? { ...likeStyle(v), locked: true } : unlocked({ ...v, locked: false });
      }
      m = putView(m, v);
    }
    return { model: p.folder === undefined ? m : fileByName(m, p.viewIds, p.folder, ctx.newId) };
  },
});

const PREDICATE: JsonSchema = {
  type: 'object',
  properties: {
    property: S.enumOf([...RULE_PROPERTIES], 'vlastnost prvku'),
    op: S.enumOf(['eq', 'neq', 'in'], 'porovnání'),
    value: {
      description: `hodnota nebo seznam hodnot; u category: ${RULE_CATEGORIES.join(', ')}; u part: cut (jen řezaná část prvku) nebo view`,
    },
  },
  required: ['property', 'op', 'value'],
};

/** Kategorie a barvy pravidla: neznámou by dovoz nastavení pravidlo vypnul a kreslení neumělo. */
function checkRule(p: { conditions: Predicate[]; effect: GraphicEffect }): void {
  for (const c of p.conditions.filter((x) => x.property === 'category'))
    for (const v of [c.value].flat())
      if (!isRuleCategory(v))
        fail('invalid', `Kategorie „${String(v)}“ neexistuje (možné: ${RULE_CATEGORIES.join(', ')})`);
  for (const c of p.conditions.filter((x) => x.property === 'part'))
    for (const v of [c.value].flat())
      if (!(ELEMENT_PARTS as readonly unknown[]).includes(v))
        fail('invalid', `Část prvku „${String(v)}“ neexistuje (možné: ${ELEMENT_PARTS.join(', ')})`);
  for (const key of ['lineColor', 'fillColor', 'surfaceColor'] as const) {
    const color = p.effect[key];
    if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) fail('invalid', `${key}: barva musí být #rrggbb`);
  }
}

export const ruleCreate = defineCommand<{ name: string; conditions: Predicate[]; effect: GraphicEffect }>({
  name: 'rule.create',
  label: 'Nové pravidlo grafiky',
  description:
    'Založí pravidlo grafiky (základ 30): všechny podmínky platí → efekt (lineColor, fillColor, visible, ' +
    'items…). Pravidlo samo nic nedělá, dokud ho nepoužije kombinace přepisů nebo pohled (view.setRules).',
  group: 'Zobrazení',
  params: S.object(
    {
      name: { type: 'string' },
      conditions: { type: 'array', items: PREDICATE, minItems: 1 },
      effect: { ...EFFECT_SCHEMA, description: 'efekt grafiky, např. { "lineColor": "#c62828" }' },
    },
    ['name', 'conditions', 'effect'],
  ),
  examples: [
    {
      name: 'Trámy červeně',
      conditions: [{ property: 'category', op: 'eq', value: 'beam' }],
      effect: { lineColor: '#c62828' },
    },
  ],
  run(model, p, ctx) {
    if (!p.name.trim()) fail('invalid', 'Pravidlo musí mít název');
    checkRule(p);
    const d = withHatchOfEffect(model.display, p.effect);
    if (!d) return fail('not-found', 'Šrafa v pravidle neexistuje (viz hatch.list)');
    const rule: Rule = { id: ctx.newId(), name: p.name.trim(), conditions: p.conditions, effect: p.effect };
    return { model: setDisplay(model, { ...d, rules: { ...d.rules, [rule.id]: rule } }), created: [rule.id] };
  },
});

export const VIEW_FOLDER_COMMANDS = [viewSetFolder, viewSetMany, ruleCreate, ruleDelete] as const;
