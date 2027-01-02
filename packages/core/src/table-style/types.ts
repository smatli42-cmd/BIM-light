// Styl tabulky (docs/STAV-styly-tabulek.md): písmo částí, čáry, výšky řádků a šířky sloupců výkazu. Styl je záznam
// projektu, který používá víc výkazů; výkaz nese odkaz na styl a to, v čem se od něj liší.
import type { Id } from '../ids/index.ts';
import type { LineType } from '../line-type/library.ts';

/** Části tabulky: název nad ní, záhlaví, boční (první) sloupec, řádky, nadpisy skupin, součty. */
export const TABLE_PARTS = ['title', 'head', 'side', 'row', 'group', 'total'] as const;
export type TablePart = (typeof TABLE_PARTS)[number];
export const TABLE_PART_LABELS: Readonly<Record<TablePart, string>> = {
  title: 'Název',
  head: 'Záhlaví',
  side: 'Boční sloupec',
  row: 'Řádky',
  group: 'Skupiny',
  total: 'Součet',
};

/** Čáry tabulky. */
export const TABLE_LINES = ['outer', 'head', 'side', 'col', 'row', 'total'] as const;
export type TableLineKey = (typeof TABLE_LINES)[number];
export const TABLE_LINE_LABELS: Readonly<Record<TableLineKey, string>> = {
  outer: 'Obrys',
  head: 'Pod záhlavím',
  side: 'Vedle bočního sloupce',
  col: 'Mezi sloupci',
  row: 'Mezi řádky',
  total: 'Nad součtem',
};

export const TABLE_ALIGNS = ['left', 'center', 'right'] as const;
export type TableAlign = (typeof TABLE_ALIGNS)[number];
export const TABLE_VALIGNS = ['top', 'middle', 'bottom'] as const;
export type TableValign = (typeof TABLE_VALIGNS)[number];

/** Písmo a podklad jedné části. */
export interface TablePartLook {
  /** Název písma; null = písmo výkresu. */
  readonly font: string | null;
  /** Výška velkých písmen (mm na papíře). */
  readonly size: number;
  readonly bold: boolean;
  readonly italic: boolean;
  /** Velká písmena. */
  readonly upper: boolean;
  /** Prostrkání: mezera navíc za každým písmenem (mm). */
  readonly spacing: number;
  /** null = barva čar výkresu. */
  readonly color: string | null;
  /** Podklad; null = bez podkladu. */
  readonly fill: string | null;
  /** null = podle obsahu: text vlevo, čísla vpravo. */
  readonly align: TableAlign | null;
  /** null = nahoře, v tabulce s obrázky na střed. */
  readonly valign: TableValign | null;
}

export interface TableLine {
  /** Číslo pera (základ 32); null = čára se nekreslí. */
  readonly pen: number | null;
  readonly lineType: LineType;
  /** null = barva čar výkresu. */
  readonly color: string | null;
}

/** Druhy řádků s vlastní nejmenší výškou. */
export const TABLE_ROWS = ['head', 'row', 'group', 'total'] as const;
export type TableRowKind = (typeof TABLE_ROWS)[number];

/** Sloupec: null = podle výkazu (šířka podle textu, nadpis a desetinná místa pole, zarovnání části). */
export interface TableColumnLook {
  readonly width: number | null;
  readonly label: string | null;
  readonly decimals: number | null;
  readonly align: TableAlign | null;
}

/** Kdo píše název výkazu: titulek výkresu (dosavadní vzhled), tabulka sama, nebo nikdo. */
export const TABLE_TITLES = ['sheet', 'own', 'none'] as const;
export type TableTitle = (typeof TABLE_TITLES)[number];

export interface TableStyleBody {
  readonly parts: Readonly<Record<TablePart, TablePartLook>>;
  readonly lines: Readonly<Record<TableLineKey, TableLine>>;
  /** Dolní hrana jinou čarou než zbytek obrysu (dosavadní vzhled); null = jako obrys. */
  readonly bottomLine: TableLine | null;
  /** Nejmenší výška řádku (mm); delší text ji zvětší. */
  readonly heights: Readonly<Record<TableRowKind, number>>;
  /** Okraj textu v buňce vlevo a vpravo (mm). */
  readonly pad: number;
  /** Řádkování zalomeného textu (násobek výšky písma). */
  readonly leading: number;
  /** Podklad každého druhého řádku; null = bez něj. */
  readonly zebra: string | null;
  readonly title: TableTitle;
  /** Nadpis sloupce s jednotkou zůstane vlevo, i když čísla pod ním jsou vpravo (dosavadní vzhled). */
  readonly unitHeadLeft: boolean;
  /** Klíč `<zdroj výkazu>:<klíč sloupce>` – šířka nepřejde na sloupec stejného názvu v jiném druhu výkazu. */
  readonly columns: Readonly<Record<string, TableColumnLook>>;
}

export interface TableStyle extends TableStyleBody {
  readonly id: Id;
  readonly name: string;
}

/** Část stylu: jen zadané hodnoty. */
export interface TablePatch {
  readonly parts?: Readonly<Partial<Record<TablePart, Partial<TablePartLook>>>>;
  readonly lines?: Readonly<Partial<Record<TableLineKey, Partial<TableLine>>>>;
  readonly bottomLine?: TableLine | null;
  readonly heights?: Readonly<Partial<Record<TableRowKind, number>>>;
  readonly pad?: number;
  readonly leading?: number;
  readonly zebra?: string | null;
  readonly title?: TableTitle;
  readonly unitHeadLeft?: boolean;
  readonly columns?: Readonly<Record<string, Partial<TableColumnLook>>>;
}

/** Vzhled výkazu: styl a odchylka jen tohoto výkazu. */
export interface ScheduleLook {
  readonly styleId: Id;
  readonly over?: TablePatch;
}

/** Sloupec s obrázkem nemá pole výkazu. */
export const PICTURE_COLUMN = '@obrázek';
export const columnKey = (source: string, field: string): string => `${source}:${field}`;
export const AUTO_COLUMN: TableColumnLook = { width: null, label: null, decimals: null, align: null };
