// Nový projekt ze šablony (Soubor › Nový, návrh šablon a pohledů 4.2). Projekt dostane nové id a název; budova,
// podlaží a prvky šablony „včetně prvků“ (IFC instance) nová id, aby dva projekty z jedné šablony neměly stejné
// GlobalId. Typy, styly, materiály a pohledy si id ponechají (jako Revit u šablony) – převzetí nastavení podle
// nich páruje projekt se svou šablonou; otisky položek (`templateRef.items`) jsou výchozí stav pro „šablona má změny“.
import { idMap, remapIds } from '../clipboard/remap.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { withoutClientInfo } from '../project-info/standard.ts';
import { originPrints } from '../standards/prints.ts';
import { TEMPLATE_ELEMENT_PARTS } from './strip.ts';
import { summarizeTemplate } from './summary.ts';
import type { Template, TemplateSummary } from './types.ts';

export function projectFromTemplate(t: Template, newId: IdGenerator, name: string): Model {
  const map = new Map<Id, Id>();
  const p = t.project as unknown as Record<string, object>;
  for (const part of ['buildings', 'storeys', ...TEMPLATE_ELEMENT_PARTS])
    for (const id of Object.keys(p[part] ?? {})) map.set(id, newId());
  // Šablona uložená dřív (do vydání 1) ještě mohla nést údaje klienta – do nového projektu nesmí.
  const { atypLibrary, ...rest } = withoutClientInfo(t.project);
  // Položka Moje atypy je uzavřený balíček s vlastními id; přepsaná by se lišila od téže položky v prohlížeči.
  const m = withoutLostSheets({ ...remapIds(rest, idMap(map)), atypLibrary });
  const { templateRef: _old, ...project } = m.project;
  const templateRef = { id: t.id, name: t.name, version: t.version, items: originPrints(m) };
  return { ...m, project: { ...project, id: newId(), name: name.trim() || 'Nový projekt', templateRef } };
}

/** Dřív uložená šablona mohla v pohledu nést výkres podhledů, který v ní není (strip.ts, cleanView). */
function withoutLostSheets(m: Model): Model {
  const views = Object.values(m.views).map((v) => {
    if (!v.ceilingSheet || m.sheets[v.ceilingSheet.sheetId]) return v;
    const { ceilingSheet: _lost, ...rest } = v;
    return rest;
  });
  return { ...m, views: Object.fromEntries(views.map((v) => [v.id, v])) };
}

/** Náhled šablony pro výběr (styly, podlaží, pohledy, typy). */
export const templatePreview = (t: Template): TemplateSummary => summarizeTemplate(t.project);
