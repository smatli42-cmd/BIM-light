// Zbytek jemných úprav vlastní šablony (PS6): nová prázdná šablona, údaje předmětu, vztahy a kontroly (skupiny
// materiálů template-roles.ts). Kontrola a zápis jsou společné (template-edit.ts).
import type { Id } from '../../ids/index.ts';
import {
  ITEM_FUNCTIONS,
  ITEM_MOUNT_KINDS,
  type CustomTemplate,
  type CustomTemplateDef,
  type ItemFunction,
  type ItemMountKind,
  type TemplateSeating,
  type TemplateTakes,
} from '../../item-template/custom-types.ts';
import { renameKey, useText } from '../../item-template/edit/map-formulas.ts';
import { formulaProblem } from '../../item-template/edit/formula-problem.ts';
import { partMountOf } from '../../item-template/furniture-part.ts';
import { SEATING_KINDS } from '../../item/seating/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate, FORMULA, KEY } from './template-edit.ts';
import { TEMPLATE_ROLE_COMMANDS } from './template-roles.ts';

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

/** Osazení v údajích šablony (jazyk: itemTemplate.language › definition.seating). */
const TEMPLATE_SEATING_SCHEMA = S.object(
  {
    kinds: {
      type: 'array',
      items: S.enumOf(SEATING_KINDS, 'top = na desku, recessed = zapuštěné, under = pod desku'),
      minItems: 1,
      description: 'povolená osazení, první je výchozí',
    },
    above: FORMULA,
    maxAbove: FORMULA,
    rim: FORMULA,
  },
  ['kinds'],
);

/** Míry, které díl nábytku převezme (jazyk: itemTemplate.language › furnitureParts). */
const TAKES_SCHEMA = S.object(
  {
    width: { type: 'string', description: 'míra = šířka stolu nebo čalouněné plochy' },
    depth: { type: 'string', description: 'míra = hloubka stolu nebo police, u čalounění tloušťka' },
    height: { type: 'string', description: 'míra = výška pod desku stolu nebo čalouněné plochy' },
    count: { type: 'integer', enum: [1, 2], description: 'doporučený počet podnoží' },
  },
  [],
);

export const itemTemplateSetInfo = defineCommand<{
  id: Id;
  markPrefix?: string;
  function?: ItemFunction;
  mounts?: ItemMountKind[];
  description?: string;
  seating?: TemplateSeating | null;
  takes?: TemplateTakes | null;
}>({
  name: 'itemTemplate.setInfo',
  label: 'Údaje šablony předmětu',
  description:
    'Změní údaje vlastní šablony: markPrefix (předpona značky typu, ST → ST1), function (funkce předmětu), mounts ' +
    '(kam se dá uložit, první je výchozí), seating (osazení do desky: { kinds, above, maxAbove, rim }, null = bez; ' +
    'jen s mounts faceTop) a description. K čemu předmět slouží: mounts ["front"] = úchytka čela, ["tableBase"] = ' +
    'podnož stolu nebo skříně, ["leg"] = noha nábytku, ["shelfSupport"] = podpěra police, ["upholstery"] = čalounění desky (funkce se sama nastaví na kování, návratem na jiné uložení na ' +
    'nábytek); takes { width, depth, height = klíč míry, count 1 | 2 } = co díl převezme od stolu, police nebo desky, ' +
    'null = podle názvů měr. Název mění itemTemplate.rename.',
  group: GROUP,
  params: S.object(
    {
      id: S.id,
      markPrefix: { type: 'string', description: 'předpona značky' },
      function: S.enumOf(ITEM_FUNCTIONS, 'funkce předmětu'),
      mounts: { type: 'array', items: S.enumOf(ITEM_MOUNT_KINDS, 'uložení'), minItems: 1 },
      description: { type: 'string', description: 'popis šablony' },
      seating: { oneOf: [TEMPLATE_SEATING_SCHEMA, { type: 'null' }], description: 'osazení do desky' },
      takes: { oneOf: [TAKES_SCHEMA, { type: 'null' }], description: 'převzaté míry dílu nábytku' },
    },
    ['id'],
  ),
  run: (model, { id, seating, takes, ...patch }) =>
    editTemplate(model, id, (t) => {
      const { seating: old, takes: had, ...rest } = { ...t, ...patch };
      const [was, now] = [partMountOf(t), partMountOf(rest)];
      const seat = seating === undefined ? old : seating;
      const take = takes === undefined ? (was === now ? had : undefined) : takes;
      // Díl nábytku je vždy kování; předmět, který jím přestal být, je zase nábytek.
      const fn = was === now ? {} : { function: now ? ('hardware' as const) : ('furniture' as const) };
      return {
        ...rest,
        ...(!patch.function && fn),
        ...(seat && !now && { seating: seat }),
        ...(take && { takes: take }),
      };
    }),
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

export const TEMPLATE_RULE_COMMANDS = [
  itemTemplateNew,
  itemTemplateSetInfo,
  itemTemplateSetRelation,
  itemTemplateRemoveRelation,
  itemTemplateSetCheck,
  itemTemplateRemoveCheck,
  ...TEMPLATE_ROLE_COMMANDS,
];
