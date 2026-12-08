// Soubor šablony `.bimtpl` (návrh šablon a pohledů 4.3): JSON { format, id, name, description, version, savedAt,
// schemaVersion, project }. Načtení vede přes parseProject – stejné migrace, kontrola tvaru i celistvosti jako
// u projektu (základy 9, 35); novější šablona nebo poškozený soubor se odmítne a nic se nezmění.
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { PROJECT_FORMAT, parseProject, serializeProject } from '../persistence/project-file.ts';
import { TEMPLATE_FORMAT, type Template, type TemplateMeta } from './types.ts';

export type TemplateLoad =
  | { readonly ok: true; readonly template: Template; readonly migratedFrom?: number }
  | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Text souboru šablony; nečíslo v modelu odmítne stejně jako uložení projektu. */
export function serializeTemplate(t: Template): string {
  const project = JSON.parse(serializeProject(t.project)) as Record<string, unknown>;
  delete project['format'];
  const { project: _p, ...meta } = t;
  return JSON.stringify({
    format: TEMPLATE_FORMAT,
    ...meta,
    schemaVersion: t.project.schemaVersion,
    project,
  });
}

/** Hlavička z objektu souboru; chybná pole = null. */
function readMeta(raw: Record<string, unknown>): TemplateMeta | null {
  const { id, name, description, version, savedAt } = raw;
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim()) return null;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  return {
    id,
    name,
    description: typeof description === 'string' ? description : '',
    version,
    savedAt: typeof savedAt === 'string' ? savedAt : '',
  };
}

/** Šablona ze souboru (text nebo už rozebraný JSON). */
export function parseTemplate(input: string | unknown): TemplateLoad {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Soubor není platný JSON' };
    }
  }
  if (!isRecord(raw) || raw['format'] !== TEMPLATE_FORMAT)
    return { ok: false, error: 'Soubor není šablona BIM-light' };
  const meta = readMeta(raw);
  if (!meta) return { ok: false, error: 'Šablona je poškozená (chybí id, název nebo verze)' };
  if (!isRecord(raw['project'])) return { ok: false, error: 'Šablona je poškozená (chybí projekt)' };
  const r = parseProject(JSON.stringify({ ...raw['project'], format: PROJECT_FORMAT }));
  if (!r.ok) return { ok: false, error: `Šablona „${meta.name}“: ${r.error}` };
  const template: Template = { ...meta, project: r.model };
  return r.migratedFrom === undefined
    ? { ok: true, template }
    : { ok: true, template, migratedFrom: r.migratedFrom };
}

/** Jen hlavička bez migrace (rychlý seznam); null = soubor není čitelná šablona. */
export function peekTemplate(text: string): (TemplateMeta & { schemaVersion: number }) | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw['format'] !== TEMPLATE_FORMAT) return null;
    const meta = readMeta(raw);
    const v = raw['schemaVersion'];
    return meta ? { ...meta, schemaVersion: typeof v === 'number' ? v : SCHEMA_VERSION } : null;
  } catch {
    return null;
  }
}

/** Šablona z hotového modelu šablony a hlavičky. */
export const makeTemplate = (meta: TemplateMeta, project: Model): Template => ({ ...meta, project });
