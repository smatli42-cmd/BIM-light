// Vlastní šablony předmětů jako data (navrh-p2b-sablony 6.1, PS2): založení, změna s přepočtem kusů,
// kopie, přejmenování a smazání (jen nepoužité). Definici zkontroluje výpočet ve výchozích mírách.
import type { Id } from '../../ids/index.ts';
import type { CustomTemplate, CustomTemplateDef } from '../../item-template/custom-types.ts';
import { evaluateTemplate } from '../../item-template/evaluate-template.ts';
import { formatIssue } from '../../item-template/formula/ast.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkMountsKept, refitTemplate, typesUsing } from './template-refit.ts';
import { GROUP } from './shared.ts';

export const DEFINITION_SCHEMA: JsonSchema = {
  type: 'object',
  description:
    'Definice šablony (navrh-p2b-sablony 4): name, markPrefix (předpona označení typu), function (furniture ' +
    '/ appliance / electrical / fixture / hardware / accessory), mounts (free / faceTop / faceBottom / ' +
    'faceSide / slot; první = výchozí), params [{ key, label, unit mm|ks|°|ano/ne, default, min, max, step, ' +
    'options }], derived [{ key, formula }], checks [{ formula, message }], roles [{ key, label }] a parts ' +
    '[{ id, name, role (klíč role, nebo „výřez“ = díl se nekreslí a vyřízne otvor v hostiteli; leží pod ' +
    'předmětem, y < 0 u faceSide, z < 0 u faceTop), shape { kind: box | roundedBox, r }, x, y, z, dx, dy, ' +
    'dz (vzorce v mm, počátek = levý zadní dolní roh, y od zad k čelu), when (vzorec, 0 = díl skrytý), ' +
    'repeat { count, dx, dy, dz } (kopie i = 0…n−1 posunuté o i·krok), mirror x|y (zrcadlová kopie) }]. ' +
    'Vzorce znají míry, odvozené hodnoty a v opakování i, n. Výpočet předem ukáže itemTemplate.evaluate.',
};

/** Definice bez id (id dává příkaz), zkontrolovaná výpočtem ve výchozích mírách. */
function checkedDefinition(raw: unknown): CustomTemplateDef {
  if (!raw || typeof raw !== 'object') fail('invalid-params', 'definition: šablona potřebuje definici');
  const { id: _ignored, ...given } = raw as CustomTemplate;
  // Chybějící seznamy = prázdné (kus i kresba s nimi počítají).
  const d: CustomTemplateDef = {
    ...given,
    params: given.params ?? [],
    roles: given.roles ?? [],
    parts: given.parts ?? [],
  };
  const e = evaluateTemplate(d, {});
  const errors = [...e.issues.map(formatIssue), ...e.failed.map((f) => `checks[${f.index}]: ${f.message}`)];
  if (errors.length) fail('invalid-params', `definition: ${errors.slice(0, 5).join('; ')}`);
  return d;
}

export const templateOfModel = (m: Model, id: Id): CustomTemplate =>
  m.itemTemplates[id] ?? fail('not-found', `Šablona předmětu ${id} neexistuje`);

const putTemplate = (m: Model, t: CustomTemplate): Model => ({
  ...m,
  itemTemplates: { ...m.itemTemplates, [t.id]: t },
});

const takenNames = (m: Model, except?: Id) =>
  Object.values(m.itemTemplates)
    .filter((t) => t.id !== except)
    .map((t) => t.name);

export const itemTemplateCreate = defineCommand<{ definition: CustomTemplateDef }>({
  name: 'itemTemplate.create',
  label: 'Nová šablona předmětu',
  description:
    'Založí vlastní šablonu předmětu z definice (míry, vztahy, kontroly, díly). Kus pak vloží item.place ' +
    's template = id šablony (typ se založí sám). Obsazený název dostane „ (2)“. Vrací id šablony.',
  group: GROUP,
  params: S.object({ definition: DEFINITION_SCHEMA }, ['definition']),
  run(model, p, ctx) {
    const d = checkedDefinition(p.definition);
    const name = uniqueName(takenNames(model), d.name.trim());
    const t: CustomTemplate = { ...d, name, id: ctx.newId() };
    const notes = name !== d.name.trim() ? [`Název ${d.name} už má jiná šablona – nová je ${name}`] : [];
    return { model: putTemplate(model, t), created: [t.id], ...(notes.length && { notes }) };
  },
});

export const itemTemplateUpdate = defineCommand<{ id: Id; definition: CustomTemplateDef }>({
  name: 'itemTemplate.update',
  label: 'Upravit šablonu předmětu',
  description:
    'Nahradí definici vlastní šablony a přepočítá všechny typy a kusy: nová míra dostane výchozí hodnotu, ' +
    'odebraná míra zmizí, hodnota mimo nový rozsah se upraví (hlášky: kus, míra, stará → nová); kus, který ' +
    'neprojde kontrolou, drží starý tvar a nese chybu (item.list › stale).',
  group: GROUP,
  params: S.object({ id: S.id, definition: DEFINITION_SCHEMA }, ['id', 'definition']),
  run(model, p) {
    templateOfModel(model, p.id);
    const d = checkedDefinition(p.definition);
    const name = uniqueName(takenNames(model, p.id), d.name.trim());
    const t: CustomTemplate = { ...d, name, id: p.id };
    checkMountsKept(model, t);
    const r = refitTemplate(model, putTemplate(model, t), t);
    return { model: r.model, ...(r.notes.length && { notes: r.notes }) };
  },
});

export const itemTemplateRename = defineCommand<{ id: Id; name: string }>({
  name: 'itemTemplate.rename',
  label: 'Přejmenovat šablonu předmětu',
  description: 'Přejmenuje vlastní šablonu předmětu (název musí být volný).',
  group: GROUP,
  params: S.object({ id: S.id, name: { type: 'string', description: 'nový název' } }, ['id', 'name']),
  run(model, p) {
    const t = templateOfModel(model, p.id);
    const name = p.name.trim();
    if (!name) fail('invalid-params', 'name: šablona potřebuje název');
    if (takenNames(model, p.id).includes(name))
      fail('invalid-params', `name: název ${name} už má jiná šablona`);
    return { model: putTemplate(model, { ...t, name }) };
  },
});

export const itemTemplateDuplicate = defineCommand<{ id: Id; name?: string }>({
  name: 'itemTemplate.duplicate',
  label: 'Duplikovat šablonu předmětu',
  description: 'Kopie vlastní šablony s názvem name (výchozí „Název (2)“). Vrací id kopie.',
  group: GROUP,
  params: S.object({ id: S.id, name: { type: 'string', description: 'název kopie' } }, ['id']),
  run(model, p, ctx) {
    const t = templateOfModel(model, p.id);
    const name = uniqueName(takenNames(model), p.name?.trim() || t.name);
    const copy: CustomTemplate = { ...t, id: ctx.newId(), name };
    return { model: putTemplate(model, copy), created: [copy.id] };
  },
});

export const itemTemplateDelete = defineCommand<{ id: Id }>({
  name: 'itemTemplate.delete',
  label: 'Smazat šablonu předmětu',
  description: 'Smaže vlastní šablonu; použitou typem předmětu smazat nejde (nejdřív smaž typy).',
  group: GROUP,
  params: S.object({ id: S.id }, ['id']),
  run(model, p) {
    const t = templateOfModel(model, p.id);
    const used = typesUsing(model, p.id);
    if (used.length)
      fail(
        'invalid-params',
        `Šablonu ${t.name} používají typy ${used.map((x) => `${x.mark} ${x.name}`).join(', ')} – nejdřív je smaž`,
      );
    const { [p.id]: _gone, ...rest } = model.itemTemplates;
    return { model: { ...model, itemTemplates: rest } };
  },
});

export const ITEM_TEMPLATE_COMMANDS = [
  itemTemplateCreate,
  itemTemplateUpdate,
  itemTemplateRename,
  itemTemplateDuplicate,
  itemTemplateDelete,
];
