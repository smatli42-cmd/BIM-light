// Soubor jedné vlastní šablony předmětu (navrh-p2b-sablony 9, PS8; jako .rfa rodiny v Revitu): čitelný JSON
// s formátem, verzí, šablonou bez id a parametrickými profily, které šablona používá. Čtení souboru je jen
// kontrola tvaru dat – nic se nespouští; vzorce pak zkontroluje stejný výpočet jako itemTemplate.create.
import type { Id } from '../ids/index.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import { migrate } from '../persistence/migrate.ts';
import { PROJECT_MIGRATIONS } from '../persistence/migrations.ts';
import { PROFILE_FORM_DIMS, PROFILE_FORMS } from '../profile/param.ts';
import type { ProfileDef, ProfileForm } from '../profile/types.ts';
import type { CustomTemplate, CustomTemplateDef, PartDef } from './custom-types.ts';
import { templateProfileIds, templateProfileRefs } from './profiles-used.ts';

export const TEMPLATE_FILE_FORMAT = 'bim-light/item-template';
export const TEMPLATE_FILE_EXTENSION = '.json';
/** Největší soubor šablony (znaky) – šablona má desítky dílů, ne megabajty. */
export const TEMPLATE_FILE_MAX = 1_000_000;

/** Parametrický profil v souboru (id jen pro odkazy uvnitř souboru). */
export interface FileProfile {
  readonly id: Id;
  readonly name: string;
  readonly shape: {
    readonly kind: 'param';
    readonly form: ProfileForm;
    readonly dims: Record<string, number>;
  };
}

export interface TemplateFile {
  readonly format: typeof TEMPLATE_FILE_FORMAT;
  readonly version: number;
  readonly template: CustomTemplateDef;
  readonly profiles: readonly FileProfile[];
}

type Read<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };
const bad = <T>(error: string): Read<T> => ({ ok: false, error });

/** Pole šablony a dílu, která soubor smí mít (jiná = odmítnutí, ne tiché zahození). Úplnost hlídá typ. */
const TEMPLATE_KEYS = Object.keys({
  name: 1,
  markPrefix: 1,
  ifcPredefined: 1,
  function: 1,
  ifcClass: 1,
  mounts: 1,
  seating: 1,
  takes: 1,
  description: 1,
  params: 1,
  derived: 1,
  checks: 1,
  roles: 1,
  parts: 1,
} satisfies Record<keyof CustomTemplateDef, 1>);
const PART_KEYS = Object.keys({
  id: 1,
  name: 1,
  role: 1,
  shape: 1,
  x: 1,
  y: 1,
  z: 1,
  dx: 1,
  dy: 1,
  dz: 1,
  when: 1,
  repeat: 1,
  mirror: 1,
  from: 1,
  join: 1,
} satisfies Record<keyof PartDef, 1>);
const FILE_KEYS = ['format', 'version', 'template', 'profiles'];

/** Soubor ze šablony projektu; kreslený profil (blok Editoru 2D) do souboru nejde. */
export function templateFile(
  t: CustomTemplate,
  profiles: Readonly<Record<Id, ProfileDef>>,
): Read<TemplateFile> {
  const used: FileProfile[] = [];
  for (const id of templateProfileIds(t)) {
    const p = profiles[id];
    if (!p) return bad(`Šablona ${t.name} odkazuje na profil ${id}, který v projektu není`);
    if (p.shape.kind !== 'param')
      return bad(
        `Šablona ${t.name} používá kreslený profil „${p.name}“ – do souboru nejde; přeneste kus schránkou ` +
          '(Ctrl+C v jednom projektu, Ctrl+V v druhém)',
      );
    used.push({ id, name: p.name, shape: { kind: 'param', form: p.shape.form, dims: { ...p.shape.dims } } });
  }
  const { id: _id, ...template } = t;
  return {
    ok: true,
    value: { format: TEMPLATE_FILE_FORMAT, version: SCHEMA_VERSION, template, profiles: used },
  };
}

/** Název souboru („Konferenční stolek.json“) bez znaků, které systém souborů nedovolí. */
export const templateFileName = (name: string): string =>
  `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'Šablona'}${TEMPLATE_FILE_EXTENSION}`;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function unknownKey(o: Record<string, unknown>, allowed: readonly string[]): string | undefined {
  return Object.keys(o).find((k) => !allowed.includes(k));
}

function readProfile(x: unknown, i: number): Read<FileProfile> {
  const at = `profiles[${i}]`;
  if (!isObj(x) || typeof x['id'] !== 'string' || typeof x['name'] !== 'string' || !isObj(x['shape']))
    return bad(`${at}: profil potřebuje id, name a shape`);
  const s = x['shape'];
  const form = s['form'] as ProfileForm;
  if (s['kind'] !== 'param' || !PROFILE_FORMS.includes(form))
    return bad(`${at}.shape: jen parametrický profil (${PROFILE_FORMS.join(', ')})`);
  const dims = s['dims'];
  if (!isObj(dims)) return bad(`${at}.shape.dims: chybí rozměry`);
  for (const k of PROFILE_FORM_DIMS[form]) {
    const v = dims[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)
      return bad(`${at}.shape.dims.${k}: rozměr musí být kladné číslo`);
  }
  const clean = Object.fromEntries(PROFILE_FORM_DIMS[form].map((k) => [k, dims[k] as number]));
  return { ok: true, value: { id: x['id'], name: x['name'], shape: { kind: 'param', form, dims: clean } } };
}

function readTemplate(x: unknown): Read<CustomTemplateDef> {
  if (!isObj(x)) return bad('template: chybí šablona');
  const extra = unknownKey(x, TEMPLATE_KEYS);
  if (extra) return bad(`template.${extra}: neznámé pole šablony`);
  if (typeof x['name'] !== 'string' || !x['name'].trim())
    return bad('template.name: šablona potřebuje název');
  if (!Array.isArray(x['parts'])) return bad('template.parts: chybí seznam dílů');
  for (const [i, p] of x['parts'].entries()) {
    if (!isObj(p)) return bad(`template.parts[${i}]: díl musí být objekt`);
    const k = unknownKey(p, PART_KEYS);
    if (k) return bad(`template.parts[${i}].${k}: neznámé pole dílu`);
  }
  for (const key of ['params', 'roles', 'derived', 'checks'] as const) {
    const list = x[key];
    if (list === undefined && key !== 'params' && key !== 'roles') continue;
    if (!Array.isArray(list) || !list.every(isObj)) return bad(`template.${key}: musí být seznam objektů`);
  }
  const mounts = x['mounts'];
  if (mounts !== undefined && !(Array.isArray(mounts) && mounts.every((k) => typeof k === 'string')))
    return bad('template.mounts: musí být seznam textů');
  return { ok: true, value: x as unknown as CustomTemplateDef };
}

/** Formát, ve kterém vlastní šablony vznikly; starší kroky převodu se jich netýkají. */
const FIRST_SCHEMA = 127;

/**
 * Starší soubor projde stejnými kroky jako projekt (základ 9): převod dostane malý projekt jen se šablonou a jejími
 * profily. Poškozené části nechá být, řekne si o nich kontrola tvaru.
 */
function upgraded(data: Record<string, unknown>, version: number): Read<Record<string, unknown>> {
  const { template, profiles = [] } = data;
  if (version >= SCHEMA_VERSION || !isObj(template) || !Array.isArray(profiles))
    return { ok: true, value: data };
  const list: unknown[] = profiles;
  if (!list.every((p) => isObj(p) && typeof p['id'] === 'string')) return { ok: true, value: data };
  const id = 'soubor';
  const project = {
    schemaVersion: Math.max(version, FIRST_SCHEMA),
    itemTemplates: { [id]: { ...template, id } },
    profiles: Object.fromEntries((list as { id: string }[]).map((p) => [p.id, p])),
  };
  let r: ReturnType<typeof migrate>;
  try {
    r = migrate(project, SCHEMA_VERSION, PROJECT_MIGRATIONS);
  } catch (e) {
    return bad(`Převod šablony na novou verzi selhal (${e instanceof Error ? e.message : String(e)})`);
  }
  if (!r.ok) return bad(r.error);
  const { id: _id, ...next } = (r.data['itemTemplates'] as Record<string, Record<string, unknown>>)[id] ?? {};
  return {
    ok: true,
    value: {
      ...data,
      template: next,
      profiles: Object.values(r.data['profiles'] as Record<string, unknown>),
    },
  };
}

/** Text souboru → šablona a profily; každá chyba česky s cestou. Vzorce se kontrolují až výpočtem. */
export function readTemplateFile(text: string): Read<TemplateFile> {
  if (text.length > TEMPLATE_FILE_MAX) return bad('Soubor je na šablonu předmětu příliš velký');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return bad('Soubor není čitelný JSON – není to šablona předmětu BIM-light');
  }
  if (!isObj(data) || data['format'] !== TEMPLATE_FILE_FORMAT)
    return bad('Soubor není šablona předmětu BIM-light (chybí format „bim-light/item-template“)');
  const version = data['version'];
  if (typeof version !== 'number' || !Number.isInteger(version)) return bad('version: chybí verze souboru');
  if (version > SCHEMA_VERSION)
    return bad(
      `Soubor je z novější verze programu (${version} > ${SCHEMA_VERSION}) – aktualizujte BIM-light`,
    );
  const extra = unknownKey(data, FILE_KEYS);
  if (extra) return bad(`${extra}: neznámé pole souboru`);
  const now = upgraded(data, version);
  if (!now.ok) return now;
  const template = readTemplate(now.value['template']);
  if (!template.ok) return template;
  const raw = now.value['profiles'] ?? [];
  if (!Array.isArray(raw)) return bad('profiles: musí být seznam');
  const profiles: FileProfile[] = [];
  for (const [i, x] of raw.entries()) {
    const p = readProfile(x, i);
    if (!p.ok) return p;
    profiles.push(p.value);
  }
  const missing = templateProfileRefs(template.value).find((r) => !profiles.some((p) => p.id === r.id));
  if (missing)
    return bad(`template.${missing.field}: odkazuje na profil ${missing.id}, který v souboru není`);
  return {
    ok: true,
    value: { format: TEMPLATE_FILE_FORMAT, version, template: template.value, profiles },
  };
}
