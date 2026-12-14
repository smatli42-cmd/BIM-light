// Vlastní knihovna skříní mimo projekt (docs/STAV-nabytek-knihovna.md; Archicad Oblíbené, Revit knihovna
// rodin): položka = skříň i se spotřebiči v přihrádkách jako balíček kopie mezi projekty (Rozhodl Code 1),
// uložená přes Platform ve složce `skrine/` (jako šablony projektu). Sada = složka podle názvu.
import type { ClipPackage } from '../clipboard/types.ts';

/** Id knihovny v odkazu skříně (`Cabinet.library.libraryId`). */
export const CABINET_LIBRARY_ID = 'moje-skrine';
/** Složka knihovny v Platform (základ 13); prohlížeč ji drží v IndexedDB. */
export const CABINET_LIBRARY_DIR = 'skrine';
export const CABINET_ENTRY_FORMAT = 'bim-light-skrin';
export const CABINET_ENTRY_EXTENSION = '.bimskr';
/** Export knihovny nebo sady (záloha, jiný počítač). */
export const CABINET_LIBRARY_FORMAT = 'bim-light-knihovna-skrini';
export const CABINET_LIBRARY_EXTENSION = '.bimskrine';
/** Název skupiny pro položky bez sady. */
export const NO_SET_NAME = 'Bez sady';

/** Hlavička položky (seznam, výběr v nástroji Skříň). */
export interface CabinetEntryMeta {
  /** Trvalé id (GlobalId). */
  readonly id: string;
  readonly name: string;
  /** Sada (složka), např. „Kuchyň – spodní“; prázdná = bez sady. */
  readonly set: string;
  /** Zvyšuje se každým uložením (odkaz skříně pozná novější verzi). */
  readonly version: number;
  /** ISO čas uložení. */
  readonly savedAt: string;
}

/** Položka knihovny: hlavička + balíček skříně se spotřebiči. */
export interface CabinetEntry extends CabinetEntryMeta {
  readonly package: ClipPackage;
}

/** Souhrn položky (dotaz cabinetLibrary.list, náhled v nástroji). */
export interface CabinetEntrySummary extends CabinetEntryMeta {
  readonly cabinet: string;
  readonly size: { readonly width: number; readonly height: number; readonly depth: number };
  readonly elevation: number;
  /** Spotřebiče v přihrádkách (názvy typů). */
  readonly appliances: readonly string[];
}
