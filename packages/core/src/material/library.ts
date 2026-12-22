// Výchozí knihovna materiálů (vymyšlená data, obecné druhy): skupiny v `library/*.ts` (základ 33) –
// nový materiál = nový řádek ve skupině, kód se nemění. Projekt dostane kopie s odkazem na původ
// (základ 21); nový projekt jen základní sadu NEW_PROJECT_KEYS, ostatní jde načíst z knihovny.
import { libraryHatch } from '../hatch/registry.ts';
import { BETON } from './library/beton.ts';
import { DREVO } from './library/drevo.ts';
import { IZOLACE } from './library/izolace.ts';
import { KOVY_SKLO } from './library/kovy-sklo.ts';
import type { LibraryMaterial } from './library/make.ts';
import { OMITKY } from './library/omitky.ts';
import { SANITA } from './library/sanita.ts';
import { ZDIVO } from './library/zdivo.ts';
import { ZEMINY } from './library/zeminy.ts';
import { isHexColor, MATERIAL_PHYSICS } from './types.ts';

export type { LibraryMaterial } from './library/make.ts';

export const MATERIAL_LIBRARY_ID = 'bim-light-basic';

/** Celá knihovna základních materiálů (pořadí skupin = pořadí v okně). */
export const MATERIAL_LIBRARY: readonly LibraryMaterial[] = [
  ...ZDIVO,
  ...BETON,
  ...IZOLACE,
  ...DREVO,
  ...OMITKY,
  ...KOVY_SKLO,
  ...ZEMINY,
  ...SANITA,
];

/** Základní sada nového projektu; pořadí je pevné (id nových projektů a scén se nesmí posunout). */
export const NEW_PROJECT_KEYS = [
  'masonry-ceramic',
  'brick-solid',
  'masonry-existing',
  'reinforced-concrete',
  'concrete',
  'anhydrite',
  'mineral-wool',
  'insulation-eps',
  'wood',
  'plaster',
  'plasterboard',
  'steel',
  'gravel',
  'soil',
  'glass',
] as const;

export const libraryMaterial = (key: string): LibraryMaterial | undefined =>
  MATERIAL_LIBRARY.find((m) => m.key === key);

export const BASIC_MATERIALS: readonly LibraryMaterial[] = NEW_PROJECT_KEYS.map(
  (k) => libraryMaterial(k) as LibraryMaterial,
);

/** Kontrola knihovny (test): jedinečné klíče a názvy, šrafa existuje, barva #rrggbb, vlastnosti v rozsahu. */
export function materialLibraryErrors(items: readonly LibraryMaterial[] = MATERIAL_LIBRARY): string[] {
  const out: string[] = [];
  const keys = new Set<string>();
  const names = new Set<string>();
  for (const m of items) {
    if (keys.has(m.key)) out.push(`${m.key}: klíč se opakuje`);
    if (names.has(m.name)) out.push(`${m.key}: název ${m.name} se opakuje`);
    keys.add(m.key);
    names.add(m.name);
    if (!libraryHatch(m.hatchId)) out.push(`${m.key}: šrafa ${m.hatchId} není v knihovně`);
    if (!isHexColor(m.color)) out.push(`${m.key}: barva ${m.color}`);
    for (const p of MATERIAL_PHYSICS) {
      const v = m[p.key];
      if (v !== null && (v < p.min || v > p.max)) out.push(`${m.key}: ${p.label} ${v} mimo rozsah`);
    }
  }
  return out;
}
