// Zdroj převzetí z JSON (parametr příkazu, soubor): šablona `.bimtpl` nebo soubor projektu `.bim`. Obojí projde
// migracemi projektu a kontrolou tvaru (základy 9, 35); nečitelný nebo novější zdroj se odmítne a nic se nezmění.
import { fail } from '../commands/types.ts';
import { parseProject, PROJECT_FORMAT } from '../persistence/project-file.ts';
import { parseTemplate } from '../template/file.ts';
import { TEMPLATE_FORMAT, type Template } from '../template/types.ts';
import type { StandardsSource } from './types.ts';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const sourceOfTemplate = (t: Template): StandardsSource => ({
  kind: 'template',
  id: t.id,
  name: t.name,
  version: t.version,
  model: t.project,
});

/** Šablona z parametru (objekt souboru `.bimtpl`); chyba = odmítnutí s důvodem. */
export function readTemplateParam(input: unknown): Template {
  const r = parseTemplate(input);
  if (!r.ok) return fail('invalid', r.error);
  return r.template;
}

/** Rozebraný zdroj k objektu souboru: náhled v dialogu se ptá opakovaně na tentýž soubor (migrace jen jednou). */
const parsed = new WeakMap<object, StandardsSource>();

function parseSource(raw: Record<string, unknown>): StandardsSource {
  if (raw['format'] === TEMPLATE_FORMAT) return sourceOfTemplate(readTemplateParam(raw));
  if (raw['format'] !== PROJECT_FORMAT)
    return fail('invalid-params', 'Zdroj nastavení musí být šablona (.bimtpl) nebo projekt (.bim) BIM-light');
  const r = parseProject(JSON.stringify(raw));
  if (!r.ok) return fail('invalid', `Zdroj nastavení: ${r.error}`);
  return { kind: 'project', id: r.model.project.id, name: r.model.project.name, model: r.model };
}

/** Zdroj převzetí: šablona nebo projekt jako objekt (nebo text) JSON. */
export function readStandardsSource(input: unknown): StandardsSource {
  let raw = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return fail('invalid-params', 'Zdroj nastavení není platný JSON');
    }
  }
  if (!isRecord(raw))
    return fail('invalid-params', 'Zdroj nastavení musí být šablona (.bimtpl) nebo projekt (.bim) BIM-light');
  const hit = parsed.get(raw);
  if (hit) return hit;
  const source = parseSource(raw);
  parsed.set(raw, source);
  return source;
}
