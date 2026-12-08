// Nový projekt ze šablony (Soubor › Nový, návrh šablon a pohledů 4.2). Projekt dostane nové id a název; budova
// a podlaží (IFC instance stavby) nová id, aby dva projekty z jedné šablony neměly stejné GlobalId. Typy, styly,
// materiály a pohledy si id ponechají (jako Revit u šablony) – SP4 podle nich páruje převzetí nastavení.
import { idMap, remapIds } from '../clipboard/remap.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { summarizeTemplate } from './summary.ts';
import type { Template, TemplateSummary } from './types.ts';

export function projectFromTemplate(t: Template, newId: IdGenerator, name: string): Model {
  const map = new Map<Id, Id>();
  for (const id of [...Object.keys(t.project.buildings), ...Object.keys(t.project.storeys)])
    map.set(id, newId());
  const m = remapIds(t.project, idMap(map));
  const { templateRef: _old, ...project } = m.project;
  return {
    ...m,
    project: {
      ...project,
      id: newId(),
      name: name.trim() || 'Nový projekt',
      templateRef: { id: t.id, name: t.name, version: t.version },
    },
  };
}

/** Náhled šablony pro výběr (styly, podlaží, pohledy, typy). */
export const templatePreview = (t: Template): TemplateSummary => summarizeTemplate(t.project);
