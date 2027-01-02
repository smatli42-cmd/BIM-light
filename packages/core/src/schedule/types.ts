// Výkazy a legendy (základ 8, plán stěn Z8): jeden obecný mechanismus „tabulka z modelu“.
// Definice výkazu jsou data v projektu (jako výkaz v Revitu / Archicadu); obsah se vždy počítá z modelu.
import type { Id } from '../ids/index.ts';
import type { FieldCondition } from '../label/types.ts';
import type { Status } from '../model/types.ts';
import type { ScheduleLook } from '../table-style/types.ts';

/**
 * Zdroj řádků: stěny, vrstvy stěn, věnce na zdech, typy stěn (legenda skladeb), desky, místnosti, povrchy, dlaždice, trámy,
 * okna, dveře, venkovní stínění oken, schodiště a jejich díly (K5b), dílce nábytku (legenda skříní, N2), nábytek (výpis, I1c), spotřebiče (S1), vpusti (plochá střecha P3), základy (návrh základů 3.11), roviny a hrany
 * šikmých střech (STAV-strechy P3),
 * výkresy (seznam výkresů, V3), pozemky a legenda situace (navrh-situace S2), ochrany a omezení v místě (S4).
 */
export type ScheduleSource =
  | 'walls'
  | 'wall-layers'
  | 'ring-beams'
  | 'wall-types'
  | 'slabs'
  | 'rooms'
  | 'coverings'
  | 'tiles'
  | 'beams'
  | 'groups'
  | 'windows'
  | 'doors'
  | 'roof-windows'
  | 'shading'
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
  | 'ceilings'
  | 'ceiling-legend'
  | 'site-limits';
export const SCHEDULE_SOURCES: readonly ScheduleSource[] = [
  'walls',
  'wall-layers',
  'ring-beams',
  'wall-types',
  'slabs',
  'rooms',
  'coverings',
  'tiles',
  'beams',
  'groups',
  'windows',
  'doors',
  'roof-windows',
  'shading',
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
  'ceilings',
  'ceiling-legend',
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
  /** Legenda situace, legenda a výpis podhledů: pohled, ke kterému patří. */
  readonly viewId?: Id;
  /** Jen řádky, které splní všechny podmínky; chybí = bez podmínek. */
  readonly conditions?: readonly FieldCondition[];
}

/** Obrázek prvku ve výkazu (schéma okna a dveří); které strany a kóty jdou zvolit, říká zdroj (picture.ts). */
export interface SchedulePicture {
  readonly on: boolean;
  /** Měřítko všech obrázků výkazu (jmenovatel: 50 = 1:50). */
  readonly scale: number;
  /** Kóty obrázku: klíč z `dims` zdroje, `none` = bez kót. */
  readonly dims: string;
  /** Odkud se na prvek kouká: klíč ze `sides` zdroje. */
  readonly side: string;
}

/** Podoba výkazu: řádky tabulky, nebo karta na každý řádek. */
export const SCHEDULE_FORMS = ['table', 'cards'] as const;
export type ScheduleForm = (typeof SCHEDULE_FORMS)[number];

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
  /** Obrázek prvku; chybí = bez obrázku. */
  readonly picture?: SchedulePicture;
  /** Podoba; chybí = tabulka. */
  readonly form?: ScheduleForm;
  /** Styl tabulky a odchylka od něj; chybí = výchozí vzhled (grafika listu). */
  readonly look?: ScheduleLook;
}

/** Hodnota buňky: text, číslo (v jednotce pole), nebo ano / ne. */
export type CellValue = string | number | boolean;
export type ScheduleRow = Readonly<Record<string, CellValue>>;
/** Skrytá buňka řádku: id prvku, ze kterého se kreslí obrázek (zdroj s `picture` ji vyplní). */
export const ELEMENT_CELL = '@prvek';
/** Skrytá buňka: řádek je součet, který zdroj počítá sám (různé jednotky v jednom sloupci). */
export const TOTAL_CELL = '@součet';
/** Skrytá buňka: pořadí druhů před řazením podle značky (okna, pak balkonové dveře). */
export const RANK_CELL = '@pořadí';

/** Skrytá buňka: nadpis nad řádky (sestava nábytku), ne prvek. */
export const HEAD_CELL = '@nadpis';
/** Začátek skryté buňky s úplnou hodnotou pro podmínku (`@filtr:room` = „1.02 Koupelna“). */
export const FILTER_CELL = '@filtr:';

export const DEFAULT_FILTER: ScheduleFilter = {
  storeyIds: [],
  statuses: [],
  variants: 'main',
  onlyUsed: true,
};

/** Filtr nově založeného výkazu: bourané prvky se do něj samy nepočítají (návrhy 12-30, B1). */
export const NEW_FILTER: ScheduleFilter = { ...DEFAULT_FILTER, statuses: ['existing', 'new'] };
