// Výkazy a legendy (základ 8, plán stěn Z8): jeden obecný mechanismus „tabulka z modelu“.
// Definice výkazu jsou data v projektu (jako výkaz v Revitu / Archicadu); obsah se vždy počítá z modelu.
import type { Id } from '../ids/index.ts';
import type { Status } from '../model/types.ts';

/**
 * Zdroj řádků: stěny, vrstvy stěn, typy stěn (legenda skladeb), desky, místnosti, povrchy, dlaždice, trámy,
 * okna a dveře, schodiště a jejich díly (K5b), dílce nábytku (legenda skříní, N2), nábytek (výpis, I1c), spotřebiče (S1), vpusti (plochá střecha P3), základy (návrh základů 3.11), roviny a hrany
 * šikmých střech (STAV-strechy P3),
 * výkresy (seznam výkresů, V3), pozemky a legenda situace (navrh-situace S2), ochrany a omezení v místě (S4).
 */
export type ScheduleSource =
  | 'walls'
  | 'wall-layers'
  | 'wall-types'
  | 'slabs'
  | 'rooms'
  | 'coverings'
  | 'tiles'
  | 'beams'
  | 'groups'
  | 'windows'
  | 'roof-windows'
  | 'stairs'
  | 'stair-parts'
  | 'cabinet-parts'
  | 'furniture'
  | 'appliances'
  | 'sanitary'
  | 'drains'
  | 'footings'
  | 'roof-planes'
  | 'roof-lines'
  | 'sheets'
  | 'electro-legend'
  | 'plots'
  | 'site-legend'
  | 'site-limits';
export const SCHEDULE_SOURCES: readonly ScheduleSource[] = [
  'walls',
  'wall-layers',
  'wall-types',
  'slabs',
  'rooms',
  'coverings',
  'tiles',
  'beams',
  'groups',
  'windows',
  'roof-windows',
  'stairs',
  'stair-parts',
  'cabinet-parts',
  'furniture',
  'appliances',
  'sanitary',
  'drains',
  'footings',
  'roof-planes',
  'roof-lines',
  'sheets',
  'electro-legend',
  'plots',
  'site-legend',
  'site-limits',
];

/** Ostění ve výkazu povrchů: přičíst jen u odečtených otvorů (rozpočtová praxe), u všech, u žádných. */
export const JAMB_RULES = ['deducted', 'all', 'none'] as const;
export type JambRule = (typeof JAMB_RULES)[number];

export interface ScheduleFilter {
  /** Jen tato podlaží; prázdné = všechna. */
  readonly storeyIds: readonly Id[];
  /** Jen tyto stavy; prázdné = všechny. */
  readonly statuses: readonly Status[];
  /** Hlavní model, nebo i varianty. */
  readonly variants: 'main' | 'all';
  /** Legenda: jen typy, které nějaká stěna používá. */
  readonly onlyUsed: boolean;
  /** Dílce nábytku: jen tyto skříně (legenda výkresu atypu); chybí / prázdné = všechny. */
  readonly cabinetIds?: readonly Id[];
  /** Výpis nábytku: jen kusy v těchto místnostech (I1c); chybí / prázdné = všechny. */
  readonly roomIds?: readonly Id[];
  /** Legenda situace: pohled, jehož podklady vysvětluje. */
  readonly viewId?: Id;
}

export interface ScheduleDef {
  readonly id: Id;
  readonly name: string;
  readonly source: ScheduleSource;
  /** Sloupce = klíče polí zdroje v pořadí zobrazení. */
  readonly fields: readonly string[];
  /** Seskupení (pořadí = priorita řazení). */
  readonly groupBy: readonly string[];
  /** Každý prvek na vlastním řádku (true), nebo jeden řádek za skupinu se součty (false). */
  readonly itemize: boolean;
  /** Řazení uvnitř skupiny; null = podle prvního sloupce. */
  readonly sortBy: string | null;
  readonly filter: ScheduleFilter;
  /**
   * Odečet otvorů z ploch (sekce 9: rozpočtové zvyklosti se liší): otvory s plochou do této meze (m²)
   * se neodečítají. 0 = odečíst všechny. Objem odečítá vždy všechny otvory.
   */
  readonly minOpeningArea: number;
  /** Výkaz povrchů: kdy se přičte ostění; chybí = „deducted“. */
  readonly jambRule?: JambRule;
  /** Výkaz dlaždic: prořez v % (celkem s prořezem); chybí = 10 %. */
  readonly wastePercent?: number;
}

/** Hodnota buňky: text, číslo (v jednotce pole), nebo ano / ne. */
export type CellValue = string | number | boolean;
export type ScheduleRow = Readonly<Record<string, CellValue>>;

export const DEFAULT_FILTER: ScheduleFilter = {
  storeyIds: [],
  statuses: [],
  variants: 'main',
  onlyUsed: true,
};
