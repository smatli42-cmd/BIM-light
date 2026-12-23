// Export výkresů do PDF: zadání a výsledek. Vstup jsou složené výkresy (composeSheet), výstup bajty souboru; písmo,
// čas a převod obrázků dodá hostitel (web, most k AI), protože jádro nečte soubory (základ 13).
import type { Id } from '../ids/index.ts';
import type { PdfColors } from '../sheet/export-plan.ts';

/** Soubor písma TrueType; `family` prázdná = výchozí písmo výkresu (přiložený osifont). */
export interface PdfFontFile {
  readonly family: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly data: Uint8Array;
}

export interface PdfOptions {
  readonly colors: PdfColors;
  readonly layers: boolean;
}

/** Jeden soubor PDF: název do údajů o souboru a výkresy v pořadí stránek. */
export interface PdfFileInput {
  readonly title: string;
  readonly sheetIds: readonly Id[];
  readonly options: PdfOptions;
}

export interface PdfProgress {
  readonly done: number;
  readonly total: number;
  /** Výkres, který se právě zpracovává. */
  readonly label: string;
}

/** Co export potřebuje od hostitele. */
export interface PdfEnv {
  readonly fonts: readonly PdfFontFile[];
  readonly now: Date;
  /** Obrázek, který PDF neumí vložit přímo (SVG s textem), převedený na PNG; bez převodu se vynechá a ohlásí. */
  readonly images?: ReadonlyMap<string, Uint8Array>;
  /** Volá se před každým výkresem; web tu pustí zprávu o průběhu. */
  readonly progress?: (p: PdfProgress) => void | Promise<void>;
}

export interface PdfResult {
  readonly bytes: Uint8Array;
  readonly pages: number;
  /** Názvy vrstev v souboru, v pořadí seznamu. */
  readonly layers: readonly string[];
  /** Co se nepovedlo nebo vypadá jinak než na obrazovce (česky, se jménem kresby). */
  readonly notes: readonly string[];
}
