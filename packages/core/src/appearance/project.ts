// Povrchy v projektu (základy 21, 34): projekt drží kopie použitých povrchů z knihovny a vlastní povrchy
// v `display.appearances`; knihovna je v programu, takže ji vidí každý projekt (i nový).
import { hatchCopy, libraryHatch } from '../hatch/registry.ts';
import type { DisplaySettings } from '../style/types.ts';
import { appearanceCopy, APPEARANCE_LIBRARY, libraryAppearance } from './registry.ts';
import type { Appearance } from './types.ts';

/** Povrch projektu, jinak z knihovny. */
export const findAppearance = (display: DisplaySettings, id: string): Appearance | undefined =>
  display.appearances?.[id] ?? libraryAppearance(id);

/** Všechny dostupné povrchy: projektu (kopie a vlastní), pak knihovny, kterou projekt nemá. */
export function allAppearances(display: DisplaySettings): Appearance[] {
  const own = Object.values(display.appearances ?? {});
  const ids = new Set(own.map((a) => a.id));
  return [...own, ...APPEARANCE_LIBRARY.filter((a) => !ids.has(a.id))];
}

/** Doplní do projektu kopii povrchu z knihovny (a jeho šrafy), pokud ji ještě nemá; neznámý = null. */
export function withAppearance(display: DisplaySettings, id: string): DisplaySettings | null {
  let out = display;
  if (!out.appearances?.[id]) {
    const lib = libraryAppearance(id);
    if (!lib) return null;
    out = { ...out, appearances: { ...out.appearances, [id]: appearanceCopy(lib) } };
  }
  const hatchId = out.appearances?.[id]?.hatchId;
  if (hatchId && !out.hatches[hatchId]) {
    const h = libraryHatch(hatchId);
    if (h) out = { ...out, hatches: { ...out.hatches, [hatchId]: hatchCopy(h) } };
  }
  return out;
}
