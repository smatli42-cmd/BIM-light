// Šablona projektu (návrh šablon a pohledů část 4, etapa SP3): projekt bez prvků ve stejném tvaru jako soubor
// projektu (SCHEMA_VERSION, stejné migrace). Soubor `.bimtpl` = JSON s hlavičkou šablony a modelem.
import type { Model } from '../model/types.ts';

/** Název projektu uvnitř šablony: název zakázky je údaj klienta stejně jako investor a stavba. */
export const TEMPLATE_PROJECT_NAME = 'Šablona';

export const TEMPLATE_FORMAT = 'bim-light-template';
export const TEMPLATE_EXTENSION = '.bimtpl';
/** Složka šablon v Platform (základ 13); prohlížeč ji drží v IndexedDB, most k AI na disku. */
export const TEMPLATE_DIR = 'sablony';

/** Volitelné části šablony (tabulka 4.1); nastavení zobrazení, typy a materiály jdou vždy. */
export interface TemplateParts {
  /** Budova a všechna podlaží (false = jen podlaží ±0,000). */
  readonly storeys: boolean;
  /** Uložené pohledy (false = jen pracovní okno podlaží). */
  readonly views: boolean;
  /** Prvky (stěny, kóty, 2D kresba…) – jen na výslovnou volbu (Rozhodl Code 12). */
  readonly elements: boolean;
  /** Výkresové listy bez kreseb: název, formát, razítko a složka (chybí = ne; s prvky jdou výkresy celé). */
  readonly sheets?: boolean;
}

export const DEFAULT_TEMPLATE_PARTS: TemplateParts = { storeys: true, views: true, elements: false };

/** Hlavička šablony (seznam, výběr v Soubor › Nový). */
export interface TemplateMeta {
  /** Trvalé id (GlobalId); u vestavěných pevné „builtin-…“. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Zvyšuje se každým uložením šablony (SP4 podle ní pozná „šablona má změny“). */
  readonly version: number;
  /** ISO čas uložení; vestavěná šablona prázdné. */
  readonly savedAt: string;
}

/** Celá šablona: hlavička + model bez prvků. */
export interface Template extends TemplateMeta {
  readonly project: Model;
}

/** Souhrn obsahu šablony (náhled pod seznamem, dotaz template.inspect). */
export interface TemplateSummary {
  readonly styles: readonly string[];
  readonly storeys: readonly string[];
  readonly views: number;
  readonly types: number;
  readonly materials: number;
  /** Značky 2D v knihovně projektu a vlastní razítka. */
  readonly symbols: number;
  readonly titleBlocks: number;
  readonly sheets: number;
  readonly elements: number;
}
