// Knihovna skladeb podhledů PO1–PO7 (návrh podhledů, kap. 3). Projekt dostane kopii s odkazem na původ, až když ji
// poprvé použije (základ 21) – projekt bez podhledů zůstane beze změny.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CeilingGrid, CeilingType, CeilingTypeLayer } from './types.ts';

export const CEILING_LIBRARY_ID = 'bim-light-ceiling-types';

type LibraryLayer = Omit<CeilingTypeLayer, 'materialId'> & { readonly material: string };

export type LibraryCeilingType = Omit<CeilingType, 'id' | 'layers' | 'source'> & {
  readonly key: string;
  readonly layers: readonly LibraryLayer[];
};

const GRID: CeilingGrid = { kind: 'single', spacing: 500, hanger: 'direct', hangerSpacing: 900 };
const board = (name: string, thickness: number): LibraryLayer => ({
  name,
  material: 'plasterboard',
  thickness,
});

export const CEILING_LIBRARY: readonly LibraryCeilingType[] = [
  {
    key: 'po1',
    mark: 'PO1',
    name: 'SDK hladký',
    size: '12,5 mm',
    layers: [board('SDK deska', 12.5)],
    grid: GRID,
    finish: 'Q3',
    minDrop: 45,
  },
  {
    key: 'po2',
    mark: 'PO2',
    name: 'SDK do vlhka',
    size: 'H2 12,5 mm',
    layers: [board('SDK deska H2', 12.5)],
    grid: GRID,
    finish: 'Q3',
    minDrop: 45,
  },
  {
    key: 'po3',
    mark: 'PO3',
    name: 'SDK dvojitý',
    size: '2 × 12,5 mm',
    layers: [board('SDK deska', 12.5), board('SDK deska', 12.5)],
    grid: { ...GRID, hanger: 'nonius' },
    finish: 'Q3',
    minDrop: 100,
  },
  {
    key: 'po4',
    mark: 'PO4',
    name: 'SDK požární',
    size: 'DF 15 mm',
    layers: [board('SDK deska DF', 15)],
    grid: GRID,
    finish: 'Q3',
    minDrop: 45,
  },
  {
    key: 'po5',
    mark: 'PO5',
    name: 'Kazety',
    size: '600 × 600',
    layers: [{ name: 'Minerální kazeta', material: 'mineral-tile', thickness: 15 }],
    grid: { kind: 'tee', spacing: 600, hanger: 'wire', hangerSpacing: 1200 },
    panel: { kind: 'tile', width: 600, length: 600 },
    minDrop: 120,
  },
  {
    key: 'po6',
    mark: 'PO6',
    name: 'Akustický děrovaný',
    size: 'SDK 12,5 mm',
    layers: [board('Děrovaná SDK deska', 12.5)],
    grid: { ...GRID, spacing: 320 },
    finish: 'Q3',
    panel: { kind: 'perforated', hole: 8, pitch: 18 },
    minDrop: 45,
  },
  {
    key: 'po7',
    mark: 'PO7',
    name: 'Dřevěné lamely',
    size: '90 + 20 mm',
    layers: [{ name: 'Lamela dub', material: 'oak-solid', thickness: 20 }],
    grid: GRID,
    panel: { kind: 'slat', width: 90, gap: 20 },
    minDrop: 55,
  },
];

export const DEFAULT_CEILING_KEY = 'po1';

export const libraryCeilingType = (key: string): LibraryCeilingType | undefined =>
  CEILING_LIBRARY.find((t) => t.key === key);

/** Typ podle vzoru knihovny; `materialId` překládá klíč materiálu knihovny na id v projektu. */
export function ceilingTypeFromLibrary(
  item: LibraryCeilingType,
  materialId: (key: string) => Id,
  newId: () => Id,
): CeilingType {
  const { key, layers, ...rest } = item;
  return {
    ...rest,
    id: newId(),
    layers: layers.map(({ material, ...l }) => ({ ...l, materialId: materialId(material) })),
    source: { libraryId: CEILING_LIBRARY_ID, itemId: key, version: 1 },
  };
}

/** Skladba na výběr v panelu: typy projektu a z knihovny ty, které v projektu ještě nejsou. */
export interface CeilingTypeOption {
  /** Id typu v projektu, nebo klíč knihovny (příkazy berou obojí). */
  readonly ref: string;
  readonly mark: string;
  readonly name: string;
  readonly size: string;
  /** Klíč knihovny, ze které typ vznikl (obrázek dlaždice); null = vlastní typ. */
  readonly key: string | null;
}

export function ceilingTypeOptions(m: Model): CeilingTypeOption[] {
  const own = Object.values(m.ceilingTypes);
  const byKey = new Map(own.map((t) => [t.source?.itemId, t]));
  // Pořadí knihovny drží místo dlaždice i po tom, co se skladba dostane do projektu; vlastní typy za nimi.
  const lib = CEILING_LIBRARY.map(({ key, mark, name, size }): CeilingTypeOption => {
    const t = byKey.get(key);
    return t
      ? { ref: t.id, mark: t.mark, name: t.name, size: t.size, key }
      : { ref: key, mark, name, size, key };
  });
  const shown = new Set(lib.map((o) => o.ref));
  const extra = own.filter((t) => !shown.has(t.id));
  return [
    ...lib,
    ...extra.map((t) => ({
      ref: t.id,
      mark: t.mark,
      name: t.name,
      size: t.size,
      key: t.source?.itemId ?? null,
    })),
  ];
}

/** Tloušťka desek podhledu bez roštu (mm). */
export const ceilingThickness = (t: Pick<CeilingType, 'layers'> | undefined): number =>
  t?.layers.reduce((s, l) => s + l.thickness, 0) ?? 0;
