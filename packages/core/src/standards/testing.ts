// Pomocníci testů převzetí nastavení: zdroj jako soubor (šablona `.bimtpl`, projekt `.bim`) z projektu testu,
// převzetí příkazem a náhled dotazem – tak, jak je volá aplikace i most k AI.
import { project, projectOf, type Project } from '../clipboard/testing.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { serializeProject } from '../persistence/project-file.ts';
import { parseTemplate, serializeTemplate } from '../template/file.ts';
import { projectFromTemplate } from '../template/new-project.ts';
import { templateModel } from '../template/strip.ts';
import type { StandardsPreview, StandardsPreviewItem } from './preview.ts';

export { project, type Project };
export { errors, roomWalls } from '../clipboard/testing.ts';

/** Šablona z projektu jako objekt souboru `.bimtpl` (bez prvků). */
export function templateFile(p: Project | Model, id = 'TPL', version = 1, name = 'Kancelář'): unknown {
  const model = 'editor' in p ? p.model : p;
  const t = { id, name, description: '', version, savedAt: '', project: templateModel(model) };
  return JSON.parse(serializeTemplate(t)) as unknown;
}

/** Nový projekt ze šablony (Soubor › Nový ze šablony) s vlastní řadou id. */
export function fromTemplate(file: unknown, prefix: number, name = 'Nový dům'): Project {
  const r = parseTemplate(file);
  if (!r.ok) throw new Error(r.error);
  // Řada id testu nesmí zopakovat id, které už šablona má (v aplikaci jsou id náhodná).
  const [text, next] = [JSON.stringify(file), sequentialIds(prefix)];
  const newId = () => {
    let id = next();
    while (text.includes(id)) id = next();
    return id;
  };
  return projectOf(projectFromTemplate(r.template, newId, name), newId);
}

/** Projekt jako objekt souboru `.bim` (i s prvky). */
export const projectFile = (p: Project): unknown => JSON.parse(serializeProject(p.model)) as unknown;

/** Id záznamu podle názvu v části nastavení zobrazení. */
export function displayId(
  m: Model,
  part: 'styles' | 'layers' | 'rules' | 'layerCombinations',
  name: string,
): Id {
  const hit = Object.values(m.display[part]).find((x) => x.name === name);
  if (!hit) throw new Error(`Nenalezeno: ${name}`);
  return hit.id;
}

export const preview = (p: Project, params: Record<string, unknown>): StandardsPreview =>
  p.query<StandardsPreview>('project.standardsPreview', params);

/** Položka náhledu podle části a názvu. */
export function previewItem(r: StandardsPreview, part: string, name: string): StandardsPreviewItem {
  const hit = r.parts.find((x) => x.key === part)?.items.find((i) => i.name === name);
  if (!hit) throw new Error(`V náhledu chybí ${part} / ${name}`);
  return hit;
}

/** Části modelu s prvky musí po převzetí zůstat tytéž objekty (převzetí prvky nezapisuje). */
export const ELEMENT_PARTS = ['elements', 'openings', 'rooms', 'dimensions', 'stairs', 'relations'] as const;
