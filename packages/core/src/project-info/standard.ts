// Kancelářský standard informací o projektu (návrh výkresových listů 3.2): skupiny Zpracovatel, Projektanti
// a Vlastník dokumentu (pevná i vlastní pole) se uloží jako JSON a v dalším projektu načtou – nebo převezmou
// ze šablony (část „obecná nastavení“ převzetí). Údaje stavby, investora a projektu se nepřenášejí.
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { infoFieldDef, logoError, STANDARD_GROUPS } from './fields.ts';
import { infoOf, normalizeValue } from './info.ts';
import type { InfoCustomField, InfoGroupKey } from './types.ts';

export const INFO_STANDARD_FORMAT = 'bim-light-project-info';
export const INFO_STANDARD_EXTENSION = '.biminfo.json';

/** Obsah standardu (bez hlavičky souboru). */
export interface InfoStandardData {
  readonly values: Readonly<Record<string, string>>;
  readonly custom: readonly InfoCustomField[];
}

/** Soubor standardu. */
export interface InfoStandardFile extends InfoStandardData {
  readonly format: typeof INFO_STANDARD_FORMAT;
  readonly version: 1;
}

const inStandard = (g: InfoGroupKey | undefined) => !!g && STANDARD_GROUPS.includes(g);
export const CUSTOM_KEY_PATTERN = '^[a-zA-Z][a-zA-Z0-9_-]{0,39}$';

/** Část projektu, která patří do standardu; prázdná = undefined. */
export function infoStandardOf(m: Model): InfoStandardData | undefined {
  const info = infoOf(m);
  const custom = info.custom.filter((c) => inStandard(c.group));
  const keys = new Set(custom.map((c) => c.key));
  const values = Object.fromEntries(
    Object.entries(info.values).filter(([k]) => inStandard(infoFieldDef(k)?.group) || keys.has(k)),
  );
  if (!custom.length && !Object.keys(values).length) return undefined;
  return { values, custom };
}

/**
 * Model bez údajů klienta a stavby (šablona projektu): zůstanou hodnoty kancelářského standardu a názvy všech
 * vlastních polí. Model bez takových údajů se vrátí beze změny.
 */
export function withoutClientInfo(m: Model): Model {
  if (!m.project.info) return m;
  const { custom } = infoOf(m);
  const all = infoOf(m).values;
  const values = infoStandardOf(m)?.values ?? {};
  if (Object.keys(values).length === Object.keys(all).length) return m;
  return { ...m, project: { ...m.project, info: { values, custom } } };
}

export function infoStandardFile(m: Model): InfoStandardFile {
  return { format: INFO_STANDARD_FORMAT, version: 1, ...(infoStandardOf(m) ?? { values: {}, custom: [] }) };
}

/**
 * Projekt se standardem: hodnoty a vlastní pole skupin standardu se nahradí (co standard nemá, se vymaže),
 * ostatní skupiny zůstanou. Klíč vlastního pole, který projekt už má v jiné skupině, dostane nový klíč.
 */
export function withInfoStandard(m: Model, st: InfoStandardData): Model {
  const info = infoOf(m);
  const kept = info.custom.filter((c) => !inStandard(c.group));
  const taken = new Set(kept.map((c) => c.key));
  const rename = new Map<string, string>();
  const custom = st.custom.map((c) => {
    if (!taken.has(c.key)) return c;
    let i = 1;
    while (taken.has(`${c.key}${i}`) || st.custom.some((x) => x.key === `${c.key}${i}`)) i++;
    rename.set(c.key, `${c.key}${i}`);
    return { ...c, key: `${c.key}${i}` };
  });
  const dropped = new Set(info.custom.filter((c) => inStandard(c.group)).map((c) => c.key));
  const values: Record<string, string> = Object.fromEntries(
    Object.entries(info.values).filter(([k]) => !inStandard(infoFieldDef(k)?.group) && !dropped.has(k)),
  );
  for (const [k, v] of Object.entries(st.values)) values[rename.get(k) ?? k] = v;
  return { ...m, project: { ...m.project, info: { values, custom: [...kept, ...custom] } } };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function readCustom(raw: unknown): InfoCustomField[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return fail('invalid', 'Standard: „custom“ musí být seznam polí');
  return raw.map((c, i) => {
    if (!isRecord(c)) return fail('invalid', `Standard: vlastní pole ${i + 1} není objekt`);
    const { key, label, group, multiline } = c;
    if (typeof key !== 'string' || !new RegExp(CUSTOM_KEY_PATTERN).test(key) || infoFieldDef(key))
      return fail('invalid', `Standard: vlastní pole ${i + 1} má neplatný klíč`);
    if (typeof label !== 'string' || !label.trim())
      return fail('invalid', `Standard: vlastní pole „${key}“ nemá název`);
    if (!inStandard(group as InfoGroupKey))
      return fail(
        'invalid',
        `Standard: vlastní pole „${key}“ musí patřit do Zpracovatel, Projektanti nebo Vlastník`,
      );
    return {
      key,
      label: label.trim(),
      group: group as InfoGroupKey,
      ...(multiline === true ? { multiline } : {}),
    };
  });
}

/** Standard ze souboru (objekt nebo text JSON); neplatný = odmítnutí s důvodem, nic se nezmění. */
export function readInfoStandard(input: unknown): InfoStandardData {
  let raw = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return fail('invalid', 'Standard informací o projektu není platný JSON');
    }
  }
  if (!isRecord(raw) || raw['format'] !== INFO_STANDARD_FORMAT)
    return fail('invalid', 'Soubor není standard informací o projektu BIM-light');
  const custom = readCustom(raw['custom']);
  if (new Set(custom.map((c) => c.key)).size !== custom.length)
    return fail('invalid', 'Standard: dvě vlastní pole mají stejný klíč');
  const values: Record<string, string> = {};
  const rawValues = raw['values'] ?? {};
  if (!isRecord(rawValues)) return fail('invalid', 'Standard: „values“ musí být objekt');
  for (const [k, v] of Object.entries(rawValues)) {
    const c = custom.find((x) => x.key === k);
    const def = infoFieldDef(k);
    if (!c && !inStandard(def?.group)) continue; // jiné skupiny standard nenese – přeskočit
    if (typeof v !== 'string') return fail('invalid', `Standard: hodnota „${k}“ musí být text`);
    const logo = def?.kind === 'image' && v ? logoError(v) : null;
    if (logo) return fail('invalid', `Standard: ${logo}`);
    const text = normalizeValue(v, def?.kind === 'multiline' || c?.multiline === true);
    if (text) values[k] = text;
  }
  return { values, custom };
}
