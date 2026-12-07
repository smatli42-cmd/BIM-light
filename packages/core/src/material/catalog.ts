// Katalog všech knihoven materiálů (okno Materiály › Načíst z knihovny, příkaz material.load): základní
// knihovna, materiály úprav povrchů, střech a trámů. Stejný název ve víc knihovnách = jeden záznam (první
// vyhrává, jako u načtení typů). Materiál je „v projektu“, když ho projekt má stejného původu nebo jména.
import { TIMBER_C24 } from '../beam/library.ts';
import { STEEL_S235 } from '../beam/library-steel.ts';
import { COVERING_MATERIALS } from '../covering/library.ts';
import type { Id } from '../ids/index.ts';
import type { LibraryRef, Model } from '../model/types.ts';
import { ROOF_MATERIALS } from '../roof/library.ts';
import { MATERIAL_LIBRARY, MATERIAL_LIBRARY_ID } from './library.ts';
import type { Material } from './types.ts';

export interface CatalogMaterial {
  /** Klíč v katalogu = itemId v knihovně (jedinečný napříč knihovnami). */
  readonly key: string;
  readonly libraryId: string;
  readonly library: string;
  readonly material: Omit<Material, 'id' | 'source'>;
  /** Pevné id knihoven úprav, střech a trámů (použije se, je-li v projektu volné). */
  readonly fixedId: Id | null;
}

const LIBRARY_NAMES: Record<string, string> = {
  [MATERIAL_LIBRARY_ID]: 'Základní',
  'bim-light-coverings': 'Úpravy povrchů',
  'bim-light-roofs': 'Střechy',
  'bim-light-beams': 'Trámy',
};

function fromFixed(m: Material): CatalogMaterial {
  const { id, source, ...material } = m;
  const libraryId = source?.libraryId ?? '';
  return { key: id, libraryId, library: LIBRARY_NAMES[libraryId] ?? libraryId, material, fixedId: id };
}

function build(): readonly CatalogMaterial[] {
  const basic = MATERIAL_LIBRARY.map(({ key, ...material }) => ({
    key,
    libraryId: MATERIAL_LIBRARY_ID,
    library: LIBRARY_NAMES[MATERIAL_LIBRARY_ID] as string,
    material,
    fixedId: null,
  }));
  const fixed = [...COVERING_MATERIALS, ...ROOF_MATERIALS, TIMBER_C24, STEEL_S235].map(fromFixed);
  const names = new Set<string>();
  return [...basic, ...fixed].filter((e) => !names.has(e.material.name) && !!names.add(e.material.name));
}

let cache: readonly CatalogMaterial[] | null = null;

/** Všechny materiály knihoven (bez opakovaných názvů). */
export const materialCatalog = (): readonly CatalogMaterial[] => (cache ??= build());

export const catalogMaterial = (key: string): CatalogMaterial | undefined =>
  materialCatalog().find((e) => e.key === key);

export const catalogRef = (e: CatalogMaterial): LibraryRef => ({
  libraryId: e.libraryId,
  itemId: e.key,
  version: 1,
});

/** Materiál projektu, který odpovídá záznamu katalogu (stejný původ, nebo stejné jméno). */
export const catalogInProject = (model: Model, e: CatalogMaterial): Material | undefined =>
  Object.values(model.materials).find(
    (m) => (m.source?.libraryId === e.libraryId && m.source.itemId === e.key) || m.name === e.material.name,
  );
