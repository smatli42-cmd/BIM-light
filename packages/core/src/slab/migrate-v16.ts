// Migrace projektu 16 → 17 (desky D1): typy desek z knihovny a jejich skladby „pro desku“.
// Id jsou odvozená z klíče knihovny, takže opakovaná migrace dá stejný výsledek. Projekt založený před
// rozšířením knihovny materiálů (verze 1) nemá štěrk, anhydrit ani minerální vatu: chybějící materiál
// a jeho šrafa se doplní z hodnot zapsaných v migrate-v16-data.ts (revize 03-3, jako Revit při načtení
// rodiny s materiálem, který projekt nemá). Bez toho by skladby měly prázdný odkaz na materiál.
import type { Material } from '../material/types.ts';
import { SLAB_TYPE_LIBRARY, slabTypeFromLibrary } from './library.ts';
import { V16_HATCHES, V16_MATERIALS } from './migrate-v16-data.ts';

type Obj = Record<string, unknown>;

const itemOf = (m: Obj) => (m['source'] as { itemId?: string } | undefined)?.itemId;

/** Materiály a šrafy doplněné o ty, které typy desek potřebují a projekt nemá. */
function withSlabMaterials(data: Obj): Obj {
  const materials = { ...((data['materials'] ?? {}) as Record<string, Obj>) };
  const display = data['display'] as Obj | undefined;
  const hatches = { ...((display?.['hatches'] ?? {}) as Obj) };
  const have = new Set(Object.values(materials).map(itemOf));
  for (const [key, m] of Object.entries(V16_MATERIALS)) {
    if (have.has(key)) continue;
    const id = `material-${key}`;
    materials[id] = { ...m, id };
    const hatchId = String(m['hatchId']);
    if (display && !hatches[hatchId] && V16_HATCHES[hatchId]) hatches[hatchId] = V16_HATCHES[hatchId];
  }
  return { ...data, materials, ...(display ? { display: { ...display, hatches } } : {}) };
}

export function projectV16toV17(input: Obj): Obj {
  if (input['slabTypes']) return input;
  const data = withSlabMaterials(input);
  const mats = Object.values(data['materials'] as Record<string, Material>);
  const compositions = { ...((data['compositions'] ?? {}) as Obj) };
  const slabTypes: Obj = {};
  for (const item of SLAB_TYPE_LIBRARY) {
    const ids = { type: `slab-type-${item.key}`, composition: `slab-${item.key}` };
    const { type, composition } = slabTypeFromLibrary(item, mats, ids);
    // Funkci základová deska formát 17 neznal (přibyla ve 162).
    slabTypes[type.id] = type.slabFunction === 'base' ? { ...type, slabFunction: 'structure' } : type;
    compositions[composition.id] = composition;
  }
  return { ...data, slabTypes, compositions };
}
