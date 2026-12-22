// Vlastní šablony předmětů jako data (navrh-p2b-sablony 6.1, PS2): založení, změna s přepočtem kusů,
// kopie, přejmenování a smazání (jen nepoužité). Definici zkontroluje výpočet ve výchozích mírách.
import type { Id } from '../../ids/index.ts';
import type { CustomTemplate, CustomTemplateDef } from '../../item-template/custom-types.ts';
import { evaluateTemplate } from '../../item-template/evaluate-template.ts';
import { flexNotes, flexTemplate } from '../../item-template/flex.ts';
import { formatIssue } from '../../item-template/formula/ast.ts';
import { sheetContours } from '../../item-template/sheet-contour.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { partUses, usesText } from '../../cabinet/part-uses.ts';
import { partMountOf } from '../../item-template/furniture-part.ts';
import { checkMountsKept, refitTemplate, typesUsing } from './template-refit.ts';
import { GROUP } from './shared.ts';

export const DEFINITION_SCHEMA: JsonSchema = {
  type: 'object',
  description:
    'Definice šablony (navrh-p2b-sablony 4): name, markPrefix (předpona označení typu), function (furniture ' +
    '/ appliance / electrical / fixture / hardware / accessory), mounts (free / faceTop / faceBottom / ' +
    'faceSide / slot; první = výchozí; díl nábytku má jen jedno: front / tableBase / shelfSupport a function ' +
    'hardware), takes { width, depth, height = míra, kterou převezme od stolu nebo police, count 1 | 2 }, seating { kinds [top | recessed | under], above, maxAbove, rim } (osazení ' +
    'do desky nábytku; má ho mít předmět s dílem „výřez“ na faceTop), params [{ key, label, unit mm|ks|°|ano/ne, default, min, max, step, ' +
    'options }], derived [{ key, formula }], checks [{ formula, message }], roles [{ key, label }] a parts ' +
    '[{ id, name, role (klíč role, nebo „výřez“ = díl se nekreslí a vyřízne otvor v hostiteli; leží pod ' +
    'předmětem, y < 0 u faceSide, z < 0 u faceTop; „odečíst“ = odečte se z ostatních dílů, nebo jen z from [id]), shape, x, y, z, dx, dy, dz (vzorce v mm, počátek = ' +
    'levý zadní dolní roh dílu, y od zad k čelu). shape: { kind: box } | { kind: roundedBox, r } | { kind: ' +
    'cylinder, axis x|y|z, sides 8–64 } (válec vepsaný do dx × dy × dz) | { kind: extrusion, axis, fit ' +
    'stretch|exact, contour { profileId } nebo { points [[u, v]…], bulges } } (obrys v rovině kolmé na osu: ' +
    'z → u = x, v = y; y → u = x, v = z; x → u = y, v = z; stretch natáhne obrys do dílu, exact ho položí ' +
    'v mm a stačí míra v ose) | { kind: pathProfile, profileId, path [{ x, y, z }…], closed } (profil ' +
    'projektu po dráze od počátku dílu, rozměry se nezadávají) | { kind: revolve, axis, profile { points ' +
    '[[poloměr, výška]…], bulges } nebo { profileId }, offset, angle, start, segments, scale [a, b], edges } ' +
    '(rotace profilu kolem osy procházející bodem x, y, z dílu; scale = ovál) | { kind: tube, d, wall, path, ' +
    'bend, segments } (kruhová trubka po dráze) | { kind: loft, axis, sections [{ at, contour | slope, shift, edge, fillet }], ' +
    'smooth, rimFillet, baseFillet, segments, hollow { sections, smooth, rimFillet, bottomFillet, wall, through }, shell { wall, open base|back } } ' +
    '(přechod mezi 2–8 obrysy podél osy, hollow = prohlubeň od okraje ke dnu, shell = dutá skořepina, slope = sklon stěny ve °). contour smí být i funkce ' +
    '{ roundRect [š, h, r] } | { ellipse [š, h] } | { superellipse [š, h, n] } | { dShape [š, h, boky] } nebo ' +
    '{ offset, by }; podrobně itemTemplate.language. Výřez umí box, válec a obrys s osou z. ' +
    'when (vzorec, 0 = díl skrytý), ' +
    'repeat { count, dx, dy, dz } (kopie i = 0…n−1 posunuté o i·krok), mirror x|y (zrcadlová kopie) }]. ' +
    'Vzorce znají míry, odvozené hodnoty a v opakování i, n. Výpočet předem ukáže itemTemplate.evaluate, ' +
    'zkoušku v mezích měr itemTemplate.flex.',
};

/** Definice bez id (id dává příkaz), zkontrolovaná výpočtem ve výchozích mírách (profily projektu, PS3).
 * Obrys z výkresu (most PS5) se převede na body [u, v]; upozornění (otvory) jdou do notes. */
function checkedDefinition(raw: unknown, m: Model, notes: string[]): CustomTemplateDef {
  if (!raw || typeof raw !== 'object') fail('invalid-params', 'definition: šablona potřebuje definici');
  const sheet = sheetContours(raw as CustomTemplateDef);
  notes.push(...sheet.notes);
  const { id: _ignored, ...given } = sheet.def as CustomTemplate;
  // Chybějící seznamy = prázdné (kus i kresba s nimi počítají).
  const d: CustomTemplateDef = {
    ...given,
    params: given.params ?? [],
    roles: given.roles ?? [],
    parts: given.parts ?? [],
  };
  const e = evaluateTemplate(d, {}, m.profiles);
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
    's template = id šablony (typ se založí sám). Obsazený název dostane „ (2)“. Selhání v mezích měr ' +
    '(zkouška rozsahů) jen ohlásí v notes. Vrací id šablony.',
  group: GROUP,
  params: S.object({ definition: DEFINITION_SCHEMA }, ['definition']),
  run(model, p, ctx) {
    const r = addTemplate(model, p.definition, ctx.newId());
    return { model: r.model, created: [r.id], ...(r.notes.length && { notes: r.notes }) };
  },
});

/** Nová šablona z definice (create i import souboru): kontrola, volný název, zkouška rozsahů do notes. */
export function addTemplate(model: Model, raw: unknown, id: Id): { model: Model; id: Id; notes: string[] } {
  const notes: string[] = [];
  const d = checkedDefinition(raw, model, notes);
  const name = uniqueName(takenNames(model), d.name.trim());
  const t: CustomTemplate = { ...d, name, id };
  if (name !== d.name.trim()) notes.push(`Název ${d.name} už má jiná šablona – nová je ${name}`);
  notes.push(...flexNotes(flexTemplate(d, model.profiles)));
  return { model: putTemplate(model, t), id, notes };
}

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
    const sheet: string[] = [];
    const d = checkedDefinition(p.definition, model, sheet);
    const name = uniqueName(takenNames(model, p.id), d.name.trim());
    const t: CustomTemplate = { ...d, name, id: p.id };
    checkMountsKept(model, t);
    const r = refitTemplate(model, putTemplate(model, t), t);
    const notes = [...sheet, ...r.notes, ...flexNotes(flexTemplate(d, model.profiles))];
    return { model: r.model, ...(notes.length && { notes }) };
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
  description:
    'Smaže vlastní šablonu; použitou typem předmětu smazat nejde (nejdřív smaž typy). Úchytku, podnož nebo ' +
    'podpěru police použitou v nábytku také ne – chyba vypíše místa; nepoužité typy dílu smaže s ní.',
  group: GROUP,
  params: S.object({ id: S.id }, ['id']),
  run(model, p) {
    const t = templateOfModel(model, p.id);
    const used = typesUsing(model, p.id);
    const names = used.map((x) => `${x.mark} ${x.name}`).join(', ');
    const uses = partUses(
      model,
      used.map((x) => x.id),
    );
    if (uses.length)
      fail(
        'invalid-params',
        `Šablonu ${t.name} používají typy ${names}: ${usesText(uses)} – nejdřív tam vyber jiný díl`,
      );
    const placed = Object.values(model.items).some((it) => used.some((x) => x.id === it.typeId));
    // Typ dílu nábytku založil výběr v panelu – nepoužitý zmizí se šablonou.
    if (used.length && (placed || !partMountOf(t)))
      fail('invalid-params', `Šablonu ${t.name} používají typy ${names} – nejdřív je smaž`);
    const { [p.id]: _gone, ...rest } = model.itemTemplates;
    const itemTypes = Object.fromEntries(
      Object.entries(model.itemTypes).filter(([id]) => !used.some((x) => x.id === id)),
    );
    return { model: { ...model, itemTypes, itemTemplates: rest } };
  },
});

export const ITEM_TEMPLATE_COMMANDS = [
  itemTemplateCreate,
  itemTemplateUpdate,
  itemTemplateRename,
  itemTemplateDuplicate,
  itemTemplateDelete,
];
