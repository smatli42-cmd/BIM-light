// Šrafy v projektu (základy 21, 34): projekt drží kopie použitých šraf z knihovny s odkazem na původ,
// aby byl soběstačný. Materiály odkazují id šrafy; kresba bere šrafu z projektu.
import type { Material } from '../material/types.ts';
import type { DisplaySettings } from '../style/types.ts';
import { withAppearance } from '../appearance/project.ts';
import { hatchCopy, libraryHatch } from './registry.ts';
import type { Hatch } from './types.ts';

/** Šrafa projektu podle id (kopie), nebo undefined. */
export const projectHatch = (display: DisplaySettings, id: string): Hatch | undefined => display.hatches[id];

/** Doplní do projektu kopie šraf z knihovny, které materiály používají a projekt ještě nemá. */
export function withHatchesFor(display: DisplaySettings, materials: readonly Material[]): DisplaySettings {
  const add: Record<string, Hatch> = {};
  for (const id of materials.map((m) => m.hatchId)) {
    if (!id || display.hatches[id] || add[id]) continue;
    const lib = libraryHatch(id);
    if (lib) add[id] = hatchCopy(lib);
  }
  const out = Object.keys(add).length ? { ...display, hatches: { ...display.hatches, ...add } } : display;
  // Výchozí povrchy materiálů (a jejich šrafy) – navrh-povrchove-srafy 4.2.
  return materials.reduce((d, m) => (m.appearanceId && withAppearance(d, m.appearanceId)) || d, out);
}

/** Doplní kopii šrafy z pevně nastaveného efektu (pravidlo, přepis prvku); neznámá šrafa = chyba. */
export function withHatchOfEffect(display: DisplaySettings, effect: unknown): DisplaySettings | null {
  const hatch = (effect as { hatch?: unknown } | null)?.hatch;
  if (!hatch || typeof hatch !== 'object') return display;
  const id = (hatch as { hatchId: string }).hatchId;
  if (display.hatches[id]) return display;
  const lib = libraryHatch(id);
  return lib ? { ...display, hatches: { ...display.hatches, [id]: hatchCopy(lib) } } : null;
}

/** Šrafa projektu, jinak z knihovny (pro kontrolu před doplněním kopie). */
export const findHatch = (display: DisplaySettings, id: string): Hatch | undefined =>
  display.hatches[id] ?? libraryHatch(id);

/** Je šrafa k dispozici (v projektu nebo v knihovně)? */
export const hatchExists = (display: DisplaySettings, id: string): boolean =>
  !!display.hatches[id] || !!libraryHatch(id);
