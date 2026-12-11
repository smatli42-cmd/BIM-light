// Čtení a zápis informací o projektu (bez příkazů – ty jsou v commands/project/info.ts). Čisté funkce.
import type { Model } from '../model/types.ts';
import { INFO_FIELDS, INFO_GROUPS, infoFieldDef, PROJECT_NAME_KEY } from './fields.ts';
import type { InfoCustomField, InfoFieldValue, InfoGroupKey, InfoGroupValues, ProjectInfo } from './types.ts';

export const EMPTY_INFO: ProjectInfo = { values: {}, custom: [] };

/** Údaje projektu; chybí nebo jsou poškozené (ručně upravený soubor) = prázdné (základ 35). */
export function infoOf(m: Model): ProjectInfo {
  const i = m.project.info;
  if (!i || typeof i.values !== 'object' || i.values === null || !Array.isArray(i.custom)) return EMPTY_INFO;
  return i;
}

export const customField = (m: Model, key: string): InfoCustomField | undefined =>
  infoOf(m).custom.find((c) => c.key === key);

/** Je klíč známé pole (pevné nebo vlastní v projektu)? */
export const knownField = (m: Model, key: string): boolean => !!infoFieldDef(key) || !!customField(m, key);

/** Hodnota pole (název projektu z `project.name`; chybí = ''). */
export function infoValue(m: Model, key: string): string {
  if (key === PROJECT_NAME_KEY) return m.project.name;
  return infoOf(m).values[key] ?? '';
}

/** Konce řádků na „\n“, okraje řádků jen u jednořádkových polí. */
export function normalizeValue(value: string, multiline: boolean): string {
  const text = value.replace(/\r\n?/g, '\n');
  return multiline ? text.replace(/\s+$/, '') : text.replace(/\n+/g, ' ').trim();
}

/** Model s novými hodnotami; '' smaže hodnotu. Klíče musí být ověřené (knownField). */
export function withInfoValues(m: Model, values: Readonly<Record<string, string>>): Model {
  const info = infoOf(m);
  const next: Record<string, string> = { ...info.values };
  let name = m.project.name;
  for (const [key, raw] of Object.entries(values)) {
    const multiline = infoFieldDef(key)?.kind === 'multiline' || customField(m, key)?.multiline === true;
    const v = normalizeValue(raw, multiline);
    if (key === PROJECT_NAME_KEY) name = v || name;
    else next[key] = v;
  }
  const kept = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== ''));
  return { ...m, project: { ...m.project, name, info: { ...info, values: kept } } };
}

export function withCustom(m: Model, custom: readonly InfoCustomField[]): Model {
  return { ...m, project: { ...m.project, info: { ...infoOf(m), custom } } };
}

/** Pole po skupinách s hodnotami (pevná pole, za nimi vlastní pole skupiny v pořadí). */
export function infoGroups(m: Model): InfoGroupValues[] {
  const info = infoOf(m);
  return INFO_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    fields: [
      ...INFO_FIELDS.filter((d) => d.group === g.key).map((d): InfoFieldValue => ({
        key: d.key,
        label: d.label,
        kind: d.kind,
        value: infoValue(m, d.key),
        help: d.help,
      })),
      ...info.custom
        .filter((c) => c.group === g.key)
        .map((c): InfoFieldValue => ({
          key: c.key,
          label: c.label,
          kind: c.multiline ? 'multiline' : 'text',
          value: info.values[c.key] ?? '',
          custom: true,
        })),
    ],
  }));
}

/** Nový klíč vlastního pole: „custom1“, „custom2“… (nekoliduje s pevnými ani existujícími). */
export function newCustomKey(m: Model): string {
  for (let i = 1; ; i++) if (!knownField(m, `custom${i}`)) return `custom${i}`;
}

export const groupOf = (m: Model, key: string): InfoGroupKey | undefined =>
  infoFieldDef(key)?.group ?? customField(m, key)?.group;
