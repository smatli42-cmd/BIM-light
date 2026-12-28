// Knihovna Moje atypy mimo projekt (navrh-atyp-nabytek-2 3.13, akceptační list A5b v STAV-nabytek-atyp;
// Archicad Oblíbené, Revit knihovna rodin): položka = atyp (skříň, stůl) se spotřebiči v přihrádkách, nebo
// celá sestava (členové, společné díly, pracovní deska, spotřebiče) jako balíček kopie mezi projekty
// (Rozhodl Code A5b-1), uložená přes Platform ve složce `atypy/` (Rozhodl Code A5b-2). Bez sad (A5b-3).
import type { ClipPackage } from '../clipboard/types.ts';

/** Složka knihovny v Platform (základ 13); prohlížeč ji drží v IndexedDB. */
export const ATYP_LIBRARY_DIR = 'atypy';
export const ATYP_ENTRY_FORMAT = 'bim-light-atyp';
/** Export celé knihovny (záloha, jiný počítač). */
export const ATYP_LIBRARY_FORMAT = 'bim-light-moje-atypy';
export const ATYP_FILE_EXTENSION = '.json';

/** Druh položky = záložka seznamu Moje atypy (Skříně / Stoly / Sestavy). */
export const ATYP_KINDS = ['cabinet', 'table', 'assembly'] as const;
export type AtypKind = (typeof ATYP_KINDS)[number];

export const ATYP_KIND_NAMES: Readonly<Record<AtypKind, string>> = {
  cabinet: 'Skříně',
  table: 'Stoly',
  assembly: 'Sestavy',
};

/** Hlavička položky (seznam, výběr v nástroji). */
export interface AtypEntryMeta {
  /** Trvalé id (GlobalId). */
  readonly id: string;
  readonly name: string;
  readonly kind: AtypKind;
  /** Kategorie okna Knihovna › Nábytek (A5b-1, maketa bod 2); starý soubor bez ní = podle druhu. */
  readonly category: string;
  /** Zvyšuje se uložením se stejným názvem (odkaz v projektu pozná novější verzi). */
  readonly version: number;
  /** ISO čas uložení. */
  readonly savedAt: string;
}

/** Položka knihovny: hlavička + balíček. */
export interface AtypEntry extends AtypEntryMeta {
  readonly package: ClipPackage;
}

/** Položka uložená v projektu: hlavička a balíček jako text, aby se nemíchal s prvky projektu; převádí se až při čtení. */
export interface AtypLibraryItem extends AtypEntryMeta {
  readonly data: string;
}

/** Vlastní kategorie v projektu. */
export interface AtypCategory {
  readonly id: string;
  readonly name: string;
}

/** Souhrn položky (dotaz atypLibrary.list, náhled v nástroji). */
export interface AtypEntrySummary extends AtypEntryMeta {
  /** Celkové rozměry v mm (obálka v půdorysu × výška). */
  readonly size: { readonly width: number; readonly height: number; readonly depth: number };
  /** Počet atypů (u sestavy členové + společné díly). */
  readonly pieces: number;
  /** Spotřebiče v přihrádkách (názvy typů). */
  readonly appliances: readonly string[];
}
