// Základní materiál projektu, který jádro hledá samo (dřevo krokví, ocel tyče): podle názvu, po přejmenování podle
// původu v knihovně (fronta 20-2). Přejmenování materiálu tak nezmění kresbu, výkaz ani IFC.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { MATERIAL_LIBRARY_ID } from './library.ts';

export function basicMaterial(m: Model, name: string, itemId: string): Id | null {
  const all = Object.values(m.materials);
  const own = (x: (typeof all)[number]) =>
    x.source?.libraryId === MATERIAL_LIBRARY_ID && x.source.itemId === itemId;
  return (all.find((x) => x.name === name) ?? all.find(own))?.id ?? null;
}
