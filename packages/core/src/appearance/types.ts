// Povrch (Appearance, jako Revit „Appearance asset“) – čistě grafická položka knihovny (navrh-povrchove-srafy
// 4.2, 4.6; pokyn uživatele 2026-12-11): barva, povrchová šrafa ve skutečných mm a odkaz na volnou texturu.
// Šrafu řezu ani fyzikální vlastnosti nemá – ty má konstrukční materiál, který na povrch odkazuje
// (`Material.appearanceId`). Přetření plochy prvku vybírá povrch z této knihovny.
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

export interface Appearance {
  /** Stabilní slug „povrch.modrin-prkna-140“. */
  readonly id: string;
  readonly name: string;
  readonly category: AppearanceCategory;
  /** Barva povrchu (#rrggbb) – plocha v pohledu a 3D. */
  readonly color: string;
  /** Odkaz na vzorník (RAL 7016, NCS S 2005-Y20R), kde dává smysl. */
  readonly colorRef?: string;
  /** Modelová šrafa (mm skutečnosti); null = jen barva. */
  readonly hatchId: string | null;
  /** Natočení vzoru v rovině plochy (°). */
  readonly angle: number;
  /** Pero čar vzoru; chybí = podle položky kresby. */
  readonly pen?: number;
  /** Barva čar; chybí = tmavší barva povrchu. */
  readonly lineColor?: string;
  readonly texture?: AppearanceTexture;
  readonly version: number;
  /** Kopie v projektu: odkud pochází (základ 21). */
  readonly source?: LibraryRef;
}

/** Popis kategorie podle klíče. */
export const categoryLabel = (key: string): string =>
  APPEARANCE_CATEGORIES.find((c) => c.key === key)?.label ?? key;
