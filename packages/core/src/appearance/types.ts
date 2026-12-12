// Povrch (Appearance, jako Revit „Appearance asset“) – čistě grafická položka knihovny (navrh-povrchove-srafy
// 4.2, 4.6; pokyn uživatele 2026-12-11): barva, povrchová šrafa ve skutečných mm a odkaz na volnou texturu.
// Šrafu řezu ani fyzikální vlastnosti nemá – ty má konstrukční materiál, který na povrch odkazuje
// (`Material.appearanceId`). Přetření plochy prvku vybírá povrch z této knihovny.
import type { TileBond } from '../covering/types.ts';
import type { LibraryRef } from '../model/types.ts';

/** Strom kategorií: `parent` = nadřazená skupina (Dřevo › fasády). Pořadí = pořadí ve výběru. */
export const APPEARANCE_CATEGORIES = [
  { key: 'drevo-fasady', label: 'Dřevo – fasády', parent: 'Dřevo', short: 'fasády' },
  { key: 'drevo-podlahy', label: 'Dřevo – podlahy a terasy', parent: 'Dřevo', short: 'podlahy a terasy' },
  { key: 'beton', label: 'Beton' },
  { key: 'zdivo', label: 'Zdivo a obklady z cihel' },
  { key: 'omitky', label: 'Omítky' },
  { key: 'dlazby', label: 'Dlažby' },
  { key: 'obklady', label: 'Obklady' },
  { key: 'kamen', label: 'Kámen' },
  { key: 'krytiny', label: 'Střešní krytiny' },
  { key: 'kov', label: 'Kov' },
  { key: 'sklo', label: 'Sklo' },
  { key: 'teren', label: 'Terén a zeleň' },
  // Povrchy materiálů knihovny a úprav povrchů (Rozhodl Code 27): každý materiál má povrch; barva = barva
  // materiálu, u úprav formát dlaždic (obklad, dlažba, sokl, kazetový podhled).
  { key: 'materialy', label: 'Materiály a úpravy' },
  { key: 'vlastni', label: 'Vlastní' },
] as const;

export type AppearanceCategory = (typeof APPEARANCE_CATEGORIES)[number]['key'];
export const APPEARANCE_CATEGORY_KEYS: readonly AppearanceCategory[] = APPEARANCE_CATEGORIES.map(
  (c) => c.key,
);

/** Odkaz na volnou texturu (jen URL, v repu nic – CC0 z ambientCG / Poly Haven). */
export interface AppearanceTexture {
  readonly url: string;
  readonly source: string;
  readonly license: 'CC0';
}

/**
 * Formát dílcové šrafy povrchu (Rozhodl Code 24): přebíjí rozměr dílce šrafy – obklad 300 × 600, dlažba,
 * prkna. Stejný formát má povrch v pohledu, ve 3D i ve výkresu obkladu (spárořez úpravy povrchu).
 */
export interface AppearanceFormat {
  /** Šířka a výška dílce (mm skutečnosti). */
  readonly width: number;
  readonly height: number;
  /** Spára (mm); 0 = jen čára. */
  readonly joint: number;
  /** Vazba řad (chybí = jako šrafa). */
  readonly bond?: TileBond;
}

export interface Appearance {
  /** Stabilní slug „povrch.modrin-prkna-140“. */
  readonly id: string;
  readonly name: string;
  readonly category: AppearanceCategory;
  /** Barva povrchu (#rrggbb) – plocha v pohledu a 3D. */
  readonly color: string;
  /** Kód odstínu NCS / RAL (RAL 7016, NCS S 2005-Y20R); výpis povrchových úprav ho bere odsud. */
  readonly colorRef?: string;
  /** Modelová šrafa (mm skutečnosti); null = jen barva. */
  readonly hatchId: string | null;
  /** Formát dílce (jen šrafa s dílcem); chybí = rozměr šrafy. */
  readonly format?: AppearanceFormat;
  /** Měřítko roztečí čárové šrafy (1 = jako šrafa; jen šrafa bez dílce). */
  readonly scale?: number;
  /** Natočení vzoru v rovině plochy (°). */
  readonly angle: number;
  /** Pero čar vzoru; chybí = podle položky kresby. */
  readonly pen?: number;
  /** Barva čar a spár; chybí = tmavší barva povrchu. */
  readonly lineColor?: string;
  readonly texture?: AppearanceTexture;
  readonly version: number;
  /** Kopie v projektu: odkud pochází (základ 21). */
  readonly source?: LibraryRef;
}

/** Popis kategorie podle klíče. */
export const categoryLabel = (key: string): string =>
  APPEARANCE_CATEGORIES.find((c) => c.key === key)?.label ?? key;
