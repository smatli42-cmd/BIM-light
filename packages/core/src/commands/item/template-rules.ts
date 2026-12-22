// Zbytek jemných úprav vlastní šablony (PS6): nová prázdná šablona, údaje předmětu, vztahy, kontroly a skupiny
// materiálů. Kontrola a zápis jsou společné (template-edit.ts).
import type { Id } from '../../ids/index.ts';
import {
  ITEM_FUNCTIONS,
  ITEM_MOUNT_KINDS,
  type CustomTemplate,
  type CustomTemplateDef,
  type ItemFunction,
  type ItemMountKind,
} from '../../item-template/custom-types.ts';
import { renameKey, useText } from '../../item-template/edit/map-formulas.ts';
import { formulaProblem } from '../../item-template/edit/formula-problem.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate, FORMULA, KEY } from './template-edit.ts';

const length = (key: string, label: string, value: number) => ({
  key,
  label,
  unit: 'mm' as const,
  default: value,
});

export const itemTemplateNew = defineCommand<{
  name?: string;
  width?: number;
  depth?: number;
  height?: number;
}>({
  name: 'itemTemplate.new',
  label: 'Nová šablona předmětu (prázdná)',
  description:
    'Založí prázdnou vlastní šablonu jen s mírami šířka, hloubka a výška (výchozí 600 × 400 × 400 mm) ke skládání po ' +
    'dílech: itemTemplate.addPart, placePart, setFormula, setParam. Kus z ní jde vložit, až má viditelný díl. ' +
    'Hotovou definici najednou zakládá itemTemplate.create. Vrací id šablony.',
  group: GROUP,
  examples: [{ name: 'Lavice', width: 1200, depth: 350, height: 450 }],
  params: S.object(
    {
      name: { type: 'string', description: 'název (výchozí „Nová šablona“)' },
      width: S.number('šířka v mm', { exclusiveMinimum: 0 }),
      depth: S.number('hloubka v mm', { exclusiveMinimum: 0 }),
      height: S.number('výška v mm', { exclusiveMinimum: 0 }),
    },
    [],
  ),
  run(model, p, ctx) {
    const taken = Object.values(model.itemTemplates).map((t) => t.name);
    const t: CustomTemplate = {
      id: ctx.newId(),
      name: uniqueName(taken, p.name?.trim() || 'Nová šablona'),
      markPrefix: 'P',
      function: 'furniture',
      mounts: ['free'],
      params: [
        length('šířka', 'Šířka', p.width ?? 600),
        length('hloubka', 'Hloubka', p.depth ?? 400),
        length('výška', 'Výška', p.height ?? 400),
      ],
      roles: [],
      parts: [],
    };
    return { model: { ...model, itemTemplates: { ...model.itemTemplates, [t.id]: t } }, created: [t.id] };
  },
});

export const itemTemplateSetInfo = defineCommand<{
  id: Id;
  markPrefix?: string;
  function?: ItemFunction;
  mounts?: ItemMountKind[];
  description?: string;
}>({
  name: 'itemTemplate.setInfo',
  label: 'Údaje šablony předmětu',
  description:
    'Změní údaje vlastní šablony: markPrefix (předpona značky typu, ST → ST1), function (funkce předmětu), mounts ' +
    '(kam se dá uložit, první je výchozí) a description. Název mění itemTemplate.rename.',
  group: GROUP,
  params: S.object(
    {
      id: S.id,
      markPrefix: { type: 'string', description: 'předpona značky' },
      function: S.enumOf(ITEM_FUNCTIONS, 'funkce předmětu'),
      mounts: { type: 'array', items: S.enumOf(ITEM_MOUNT_KINDS, 'uložení'), minItems: 1 },
      description: { type: 'string', description: 'popis šablony' },
    },
    ['id'],
  ),
  run: (model, { id, ...patch }) => editTemplate(model, id, (t) => ({ ...t, ...patch })),
});

const uniqueKey = (t: CustomTemplateDef, key: string) => {
  if (t.params.some((p) => p.key === key) || (t.derived ?? []).some((x) => x.key === key))
    fail('invalid-params', `jméno „${key}“ už má jiná míra nebo vztah`);
};

export const itemTemplateSetRelation = defineCommand<{
  id: Id;
  key: string;
  newKey?: string;
  formula?: string | number;
}>({
  name: 'itemTemplate.setRelation',
  label: 'Vztah šablony',
  description:
    'Přidá nebo změní vztah vlastní šablony = dopočítanou hodnotu key ze vzorce formula (z_police = 150). newKey ' +
    'vztah přejmenuje ve všech vzorcích. formula null se nezadává – vztah maže itemTemplate.removeRelation.',
  group: GROUP,
  examples: [{ id: 'TEMPLATE_ID', key: 'z_police', formula: 150 }],
  params: S.object(
    { id: S.id, key: KEY, newKey: { type: 'string', description: 'nové jméno' }, formula: FORMULA },
    ['id', 'key'],
  ),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const list = t.derived ?? [];
      const old = list.find((x) => x.key === p.key);
      if (!old) uniqueKey(t, p.key);
      const formula =
        p.formula ?? old?.formula ?? fail('invalid-params', 'formula: nový vztah potřebuje vzorec');
      const at = old && ({ at: 'derived', index: list.indexOf(old) } as const);
      const bad = formulaProblem(t, formula, at);
      if (bad) fail('invalid-params', `derived.${p.key}: ${bad.message}`);
      const derived = old
        ? list.map((x) => (x === old ? { ...x, formula } : x))
        : [...list, { key: p.key, formula }];
      const to = p.newKey?.trim();
      if (!to || to === p.key) return { ...t, derived };
      uniqueKey(t, to);
      const renamed = derived.map((x) => (x.key === p.key ? { ...x, key: to } : x));
      return renameKey({ ...t, derived: renamed }, p.key, to);
    }),
});

export const itemTemplateRemoveRelation = defineCommand<{ id: Id; key: string }>({
  name: 'itemTemplate.removeRelation',
  label: 'Odebrat vztah šablony',
  description: 'Odebere vztah (dopočítanou hodnotu) vlastní šablony; použitý ve vzorcích odebrat nejde.',
  group: GROUP,
  params: S.object({ id: S.id, key: KEY }, ['id', 'key']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      if (!(t.derived ?? []).some((x) => x.key === p.key)) fail('not-found', `Vztah ${p.key} v šabloně není`);
      const used = useText(t, p.key);
      if (used) fail('invalid-params', `Vztah ${p.key} používá: ${used} – nejdřív uprav vzorce`);
      return { ...t, derived: (t.derived ?? []).filter((x) => x.key !== p.key) };
    }),
});

export const itemTemplateSetCheck = defineCommand<{
  id: Id;
  index?: number;
  formula?: string | number;
  message?: string;
}>({
  name: 'itemTemplate.setCheck',
  label: 'Kontrola šablony',
  description:
    'Přidá kontrolu vlastní šablony (bez index), nebo změní kontrolu na pořadí index: formula musí platit (ano), ' +
    'jinak kus hlásí message. Kontrola musí platit při výchozích mírách; meze ukáže itemTemplate.flexMatrix.',
  group: GROUP,
  examples: [
    { id: 'TEMPLATE_ID', formula: 'z_police + 100 <= výška', message: 'Police musí být pod deskou.' },
  ],
  params: S.object(
    {
      id: S.id,
      index: { type: 'integer', minimum: 0, description: 'pořadí kontroly od 0; chybí = nová' },
      formula: FORMULA,
      message: { type: 'string', description: 'hláška u kusu' },
    },
    ['id'],
  ),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const list = t.checks ?? [];
      const old = p.index === undefined ? undefined : list[p.index];
      if (p.index !== undefined && !old) fail('not-found', `Kontrola ${p.index} v šabloně není`);
      const formula =
        p.formula ?? old?.formula ?? fail('invalid-params', 'formula: kontrola potřebuje vzorec');
      const message = (p.message ?? old?.message ?? '').trim() || 'Kontrola šablony neplatí.';
      const bad = formulaProblem(t, formula);
      if (bad) fail('invalid-params', `formula: ${bad.message}`);
      const next = { formula, message };
      return { ...t, checks: old ? list.map((c) => (c === old ? next : c)) : [...list, next] };
    }),
});

export const itemTemplateRemoveCheck = defineCommand<{ id: Id; index: number }>({
  name: 'itemTemplate.removeCheck',
  label: 'Odebrat kontrolu šablony',
  description: 'Odebere kontrolu vlastní šablony na pořadí index (od 0, pořadí z itemTemplate.get › checks).',
  group: GROUP,
  params: S.object({ id: S.id, index: { type: 'integer', minimum: 0 } }, ['id', 'index']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      if (!t.checks?.[p.index]) fail('not-found', `Kontrola ${p.index} v šabloně není`);
      return { ...t, checks: t.checks.filter((_, i) => i !== p.index) };
    }),
});

/** Klíč nové skupiny z názvu (bez diakritiky, volný). */
function roleKey(t: CustomTemplateDef, label: string): string {
  const base =
    label
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-') || 'role';
  let key = base;
  for (let n = 2; t.roles.some((r) => r.key === key); n++) key = `${base}-${n}`;
  return key;
}

export const itemTemplateSetRole = defineCommand<{ id: Id; key?: string; label: string }>({
  name: 'itemTemplate.setRole',
  label: 'Skupina materiálu šablony',
  description:
    'Přidá skupinu materiálu vlastní šablony (bez key), nebo přejmenuje skupinu key na label. Díl do skupiny zařadí ' +
    'itemTemplate.setPart { role }, materiál skupiny určuje typ (itemType.update › materials). Vrací role.',
  group: GROUP,
  params: S.object(
    { id: S.id, key: { type: 'string', description: 'klíč skupiny' }, label: { type: 'string' } },
    ['id', 'label'],
  ),
  run(model, p) {
    const label = p.label.trim();
    if (!label) fail('invalid-params', 'label: skupina potřebuje název');
    let role = p.key ?? '';
    const r = editTemplate(model, p.id, (t) => {
      if (p.key && !t.roles.some((x) => x.key === p.key))
        fail('not-found', `Skupina ${p.key} v šabloně není`);
      role = p.key ?? roleKey(t, label);
      const roles = p.key
        ? t.roles.map((x) => (x.key === p.key ? { ...x, label } : x))
        : [...t.roles, { key: role, label }];
      return { ...t, roles };
    });
    return { ...r, output: { role } };
  },
});

export const itemTemplateRemoveRole = defineCommand<{ id: Id; key: string }>({
  name: 'itemTemplate.removeRole',
  label: 'Odebrat skupinu materiálu',
  description: 'Odebere skupinu materiálu vlastní šablony, ve které už není žádný díl.',
  group: GROUP,
  params: S.object({ id: S.id, key: { type: 'string' } }, ['id', 'key']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const used = t.parts.filter((x) => x.role === p.key).map((x) => x.name);
      if (used.length)
        fail('invalid-params', `Skupinu používají díly ${used.join(', ')} – nejdřív je přeřaď`);
      return { ...t, roles: t.roles.filter((r) => r.key !== p.key) };
    }),
});

export const TEMPLATE_RULE_COMMANDS = [
  itemTemplateNew,
  itemTemplateSetInfo,
  itemTemplateSetRelation,
  itemTemplateRemoveRelation,
  itemTemplateSetCheck,
  itemTemplateRemoveCheck,
  itemTemplateSetRole,
  itemTemplateRemoveRole,
];
