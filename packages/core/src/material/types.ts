// Materiál (základy 10, 34; katalog šraf a materiálů): základní vlastnosti a fyzikální vlastnosti pro
// výpočet skladby (λ, ρ, c, μ; rozhodnutí uživatele 2026-12-08). Šrafu jen odkazuje (šrafa je samostatná
// položka knihovny), barva je u materiálu. Cena, GWP a vzduchová vrstva zatím ne (etapa výpočtů).
import type { Id } from '../ids/index.ts';
import type { LibraryRef } from '../model/types.ts';

export const MATERIAL_CATEGORIES = [
  'Dřevo',
  'Zdivo',
  'Beton a potěry',
  'Izolace',
  'Omítky',
  'Povrchové úpravy',
  'Kov',
  'Sklo',
  'Zemina a sypaniny',
  'Ostatní',
] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

/**
 * Kategorie materiálů úprav povrchů (malba, štuková omítka, obklad, dlažba, podlahovina, podhled; rozhodnutí
 * uživatele 2026-12-08): úprava nemá tloušťku a do skladby nepatří – jádrová omítka je ve skladbě (Omítky).
 */
export const FINISH_CATEGORY: MaterialCategory = 'Povrchové úpravy';

export interface Material {
  readonly id: Id;
  /** Název je klíč, na který se odkazují prvky a skladby (v projektu jedinečný). */
  readonly name: string;
  readonly category: MaterialCategory;
  /** Barva materiálu (3D); 2D barvy čar a výplně se z ní odvodí, pokud nejsou přepsané. */
  readonly color: string;
  /** Id šrafy v projektu (kopie z knihovny šraf). „bez šrafy“ je normální šrafa. */
  readonly hatchId: string;
  /** Pero čar šrafy (základ 32), výchozí 1. */
  readonly hatchPen: number;
  /** Přepsaná barva čar šrafy v 2D; null = odvodit z barvy. */
  readonly lineColor: string | null;
  /** Přepsaná barva výplně řezu v 2D; null = odvodit z barvy. */
  readonly fillColor: string | null;
  /**
   * Povrchová šrafa (pohledová plocha – fasáda, terasa, střecha; navrh-povrchove-srafy 4.2): id šrafy
   * z knihovny, obvykle modelové (mm skutečnosti). Chybí / null = bez povrchové šrafy.
   */
  readonly surfaceHatchId?: string | null;
  /** Natočení povrchové šrafy v rovině plochy (°, proti směru hodin); chybí = 0. */
  readonly surfaceHatchAngle?: number;
  /** Pero čar povrchové šrafy (základ 32); chybí = 1. */
  readonly surfaceHatchPen?: number;
  /** Přepsaná barva čar povrchové šrafy; chybí / null = odvodit z barvy (jako čáry šrafy řezu). */
  readonly surfaceLineColor?: string | null;
  /** Průhledný ve 3D (jako sklo). */
  readonly transparent3D: boolean;
  /**
   * Úroveň priority spojování (id z `model.joinPriorities.levels`); null = podle kategorie. Úroveň výš
   * projede úroveň níž (join-priority/rank.ts).
   */
  readonly joinLevelId: Id | null;
  /** Tepelná vodivost λ [W/(m·K)]; null = neurčeno. */
  readonly lambda: number | null;
  /** Objemová hmotnost ρ [kg/m³]; null = neurčeno. */
  readonly density: number | null;
  /** Měrná tepelná kapacita c [J/(kg·K)]; null = neurčeno. */
  readonly heatCapacity: number | null;
  /** Faktor difuzního odporu μ [–]; null = neurčeno (u kovů a skla parotěsné). */
  readonly mu: number | null;
  readonly note: string;
  readonly source?: LibraryRef;
}

export type MaterialPhysicsKey = 'lambda' | 'density' | 'heatCapacity' | 'mu';

/** Popis fyzikální vlastnosti: značka, jednotka a rozumný rozsah (kontrola vstupu). */
export interface MaterialPhysicsInfo {
  readonly key: MaterialPhysicsKey;
  readonly label: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
}

/** Fyzikální vlastnosti materiálu pro výpočet U a kondenzace (ČSN 73 0540); rozsah = mez fyziky. */
export const MATERIAL_PHYSICS: readonly MaterialPhysicsInfo[] = [
  { key: 'lambda', label: 'Tepelná vodivost λ', unit: 'W/(m·K)', min: 0.001, max: 500 },
  { key: 'density', label: 'Objemová hmotnost ρ', unit: 'kg/m³', min: 1, max: 25000 },
  { key: 'heatCapacity', label: 'Měrná tepelná kapacita c', unit: 'J/(kg·K)', min: 1, max: 10000 },
  { key: 'mu', label: 'Faktor difuzního odporu μ', unit: '–', min: 1, max: 10000000 },
];

/** Bez fyzikálních vlastností (všechny neurčené). */
export const NO_PHYSICS: Readonly<Record<MaterialPhysicsKey, null>> = {
  lambda: null,
  density: null,
  heatCapacity: null,
  mu: null,
};

/** Platná barva materiálu: #rrggbb. */
export const HEX_COLOR = '^#[0-9a-fA-F]{6}$';
export const isHexColor = (c: string): boolean => new RegExp(HEX_COLOR).test(c);
