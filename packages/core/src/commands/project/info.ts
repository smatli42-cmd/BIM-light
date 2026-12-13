// Příkazy: informace o projektu (návrh výkresových listů 3.2 a 3.9, etapa V1) – hodnoty polí (jedno i víc
// najednou), vlastní pole (přidat, upravit, přesunout, smazat) a načtení kancelářského standardu. Každý = krok Zpět.
import {
  INFO_GROUP_KEYS,
  infoFieldDef,
  LOGO_MAX_CHARS,
  LOGO_PATTERN,
  PROJECT_NAME_KEY,
} from '../../project-info/fields.ts';
import {
  customField,
  infoOf,
  knownField,
  newCustomKey,
  withCustom,
  withInfoValues,
} from '../../project-info/info.ts';
import { CUSTOM_KEY_PATTERN, readInfoStandard, withInfoStandard } from '../../project-info/standard.ts';
import type { InfoCustomField, InfoGroupKey } from '../../project-info/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Skutečné datum RRRR-MM-DD (2026-02-30 neprojde). */
function isDate(v: string): boolean {
  const d = new Date(`${v}T00:00:00Z`);
  return DATE.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}
const GROUP = S.enumOf(
  INFO_GROUP_KEYS,
  'skupina: project, building, client, office, designers, owner, presentation',
);
const KEY = { type: 'string', description: 'klíč pole (dotaz project.info › info)' } as const;

function checkValue(key: string, value: unknown): string {
  if (typeof value !== 'string') return fail('invalid-params', `Hodnota pole „${key}“ musí být text`);
  if (infoFieldDef(key)?.kind === 'date' && value.trim() && !isDate(value.trim()))
    fail('invalid', `Datum „${key}“ zadej jako RRRR-MM-DD`);
  if (key === PROJECT_NAME_KEY && !value.trim()) fail('invalid', 'Název projektu nesmí být prázdný');
  if (infoFieldDef(key)?.kind === 'image' && value) {
    if (value.length > LOGO_MAX_CHARS) fail('invalid', 'Logo je větší než 300 kB – zmenši obrázek');
    if (!LOGO_PATTERN.test(value))
      fail('invalid', 'Logo musí být obrázek PNG, JPEG nebo SVG (data URL base64)');
  }
  return value;
}

export const projectSetInfo = defineCommand<{ values: Record<string, string> }>({
  name: 'project.setInfo',
  label: 'Informace o projektu',
  description:
    'Vyplní pole informací o projektu (jedno i víc najednou): values = { klíč pole: text }. Klíče pevných ' +
    'polí a vlastních polí vrací dotaz project.info › info (např. projectName, jobNumber, stage, date ' +
    'RRRR-MM-DD, buildingName, clientName, officeName, chiefDesigner, drawnBy). Prázdný text pole vymaže; ' +
    'víceřádková pole oddělují řádky „\\n“. stage: studie, DUR, DSP, DPZ, DPS, DSPS nebo vlastní text. ' +
    'officeLogo = logo kanceláře jako data URL (data:image/png;base64,…; PNG, JPEG, SVG do 300 kB).',
  group: 'Projekt',
  params: S.object({ values: { type: 'object', description: '{ klíč pole: text }' } }, ['values']),
  run(model, p) {
    const entries = Object.entries(p.values);
    if (!entries.length) fail('invalid-params', 'Zadej aspoň jedno pole');
    for (const [key, value] of entries) {
      if (!knownField(model, key)) fail('not-found', `Pole „${key}“ v informacích o projektu není`);
      checkValue(key, value);
    }
    return { model: withInfoValues(model, p.values) };
  },
});

function checkLabel(m: Model, label: string, except?: string): string {
  const t = label.trim();
  if (!t) fail('invalid', 'Název pole nesmí být prázdný');
  if (infoOf(m).custom.some((c) => c.key !== except && c.label === t))
    fail('invalid', `Vlastní pole „${t}“ už v projektu je`);
  return t;
}

interface AddParams {
  label: string;
  group?: InfoGroupKey;
  multiline?: boolean;
  key?: string;
  value?: string;
}

export const projectAddInfoField = defineCommand<AddParams>({
  name: 'project.addInfoField',
  label: 'Přidat pole informací o projektu',
  description:
    'Přidá vlastní pole informací o projektu na konec skupiny (výchozí project). key = vlastní klíč ' +
    '(písmena, číslice, - a _), jinak „customN“; klíč se při přejmenování nemění. Vrací klíč v created.',
  group: 'Projekt',
  params: S.object(
    {
      label: { type: 'string', description: 'název pole' },
      group: GROUP,
      multiline: { type: 'boolean', description: 'víc řádků' },
      key: { type: 'string', pattern: CUSTOM_KEY_PATTERN, description: 'klíč pole (nepovinné)' },
      value: { type: 'string', description: 'hodnota (nepovinné)' },
    },
    ['label'],
  ),
  run(model, p) {
    const label = checkLabel(model, p.label);
    if (p.key && knownField(model, p.key)) fail('invalid', `Pole s klíčem „${p.key}“ už je`);
    const key = p.key ?? newCustomKey(model);
    const field: InfoCustomField = {
      key,
      label,
      group: p.group ?? 'project',
      ...(p.multiline ? { multiline: true } : {}),
    };
    const m = withCustom(model, [...infoOf(model).custom, field]);
    return { model: p.value ? withInfoValues(m, { [key]: p.value }) : m, created: [key] };
  },
});

const existing = (m: Model, key: string): InfoCustomField =>
  customField(m, key) ??
  fail(
    infoFieldDef(key) ? 'invalid' : 'not-found',
    infoFieldDef(key) ? `Pole „${key}“ je pevné` : `Vlastní pole „${key}“ není`,
  );

export const projectUpdateInfoField = defineCommand<{ key: string; label?: string; multiline?: boolean }>({
  name: 'project.updateInfoField',
  label: 'Upravit pole informací o projektu',
  description: 'Přejmenuje vlastní pole (label) nebo přepne víc řádků (multiline). Klíč i hodnota zůstanou.',
  group: 'Projekt',
  params: S.object(
    { key: KEY, label: { type: 'string', description: 'nový název' }, multiline: { type: 'boolean' } },
    ['key'],
  ),
  run(model, p) {
    const old = existing(model, p.key);
    const label = p.label === undefined ? old.label : checkLabel(model, p.label, p.key);
    const multiline = p.multiline ?? old.multiline === true;
    const next: InfoCustomField = {
      key: old.key,
      label,
      group: old.group,
      ...(multiline ? { multiline } : {}),
    };
    const m = withCustom(
      model,
      infoOf(model).custom.map((c) => (c.key === p.key ? next : c)),
    );
    // Z víc řádků na jeden: hodnota se spojí do řádku.
    const v = infoOf(m).values[p.key];
    return { model: v && !multiline ? withInfoValues(m, { [p.key]: v }) : m };
  },
});

export const projectMoveInfoField = defineCommand<{ key: string; group?: InfoGroupKey; index?: number }>({
  name: 'project.moveInfoField',
  label: 'Přesunout pole informací o projektu',
  description:
    'Přesune vlastní pole: group = jiná skupina, index = pořadí mezi vlastními poli skupiny (0 = první; ' +
    'chybí = na konec). Pevná pole se nepřesouvají.',
  group: 'Projekt',
  params: S.object({ key: KEY, group: GROUP, index: { type: 'integer', minimum: 0 } }, ['key']),
  run(model, p) {
    const field = { ...existing(model, p.key), group: p.group ?? existing(model, p.key).group };
    const rest = infoOf(model).custom.filter((c) => c.key !== p.key);
    const inGroup = rest.filter((c) => c.group === field.group);
    const index = Math.min(p.index ?? inGroup.length, inGroup.length);
    const anchor = inGroup[index];
    const at = anchor ? rest.indexOf(anchor) : rest.length;
    return { model: withCustom(model, [...rest.slice(0, at), field, ...rest.slice(at)]) };
  },
});

export const projectDeleteInfoField = defineCommand<{ key: string }>({
  name: 'project.deleteInfoField',
  label: 'Smazat pole informací o projektu',
  description: 'Smaže vlastní pole i s hodnotou. Pevná pole smazat nejde (prázdná se jen nevyplní).',
  group: 'Projekt',
  params: S.object({ key: KEY }, ['key']),
  run(model, p) {
    existing(model, p.key);
    const info = infoOf(model);
    const values = Object.fromEntries(Object.entries(info.values).filter(([k]) => k !== p.key));
    const custom = info.custom.filter((c) => c.key !== p.key);
    return { model: { ...model, project: { ...model.project, info: { values, custom } } } };
  },
});

export const projectApplyInfoStandard = defineCommand<{ standard: unknown }>({
  name: 'project.applyInfoStandard',
  label: 'Načíst standard informací o projektu',
  description:
    'Načte kancelářský standard (obsah souboru .biminfo.json, dotaz project.infoStandard ho vrací): ' +
    'skupiny Zpracovatel, Projektanti a Vlastník dokumentu se nahradí, ostatní údaje projektu zůstanou.',
  group: 'Projekt',
  params: S.object({ standard: { type: 'object', description: 'obsah souboru standardu (JSON)' } }, [
    'standard',
  ]),
  run(model, p) {
    return { model: withInfoStandard(model, readInfoStandard(p.standard)) };
  },
});

export const PROJECT_INFO_COMMANDS = [
  projectSetInfo,
  projectAddInfoField,
  projectUpdateInfoField,
  projectMoveInfoField,
  projectDeleteInfoField,
  projectApplyInfoStandard,
] as const;
