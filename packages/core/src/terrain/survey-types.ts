// Zaměření geodeta v projektu (navrh-teren kap. 4, etapa T1c): body v m S-JTSK s výškou v Bpv a s tím, odkud výška je.
// Co program nerozhodl jistě, čeká (`waiting`) a do terénu nevstoupí; vynechaný bod v seznamu zůstává.
import type { Id } from '../ids/index.ts';
import type { SiteOrigin } from './types.ts';

/** Odkud výška je: sloupec seznamu, text nebo atribut u bodu v DXF, skutečné Z, nebo zapsaná ručně. */
export type HeightFrom = 'column' | 'text' | 'attribute' | 'z' | 'manual';
export const HEIGHT_FROMS: readonly HeightFrom[] = ['column', 'text', 'attribute', 'z', 'manual'];

/**
 * Co s bodem není jasné: bez výšky, dva texty u bodu, mimo sousedy, text bez bodu, dva body na jednom místě,
 * text odsunutý jinam než u ostatních.
 */
export type PointIssue = 'missing' | 'two' | 'suspect' | 'orphan' | 'same' | 'moved';
export const POINT_ISSUES: readonly PointIssue[] = ['missing', 'two', 'suspect', 'orphan', 'same', 'moved'];

export interface SurveyPoint {
  /** Číslo bodu přesně jako v souboru („001120005“); prázdné = bod číslo nemá. */
  readonly no: string;
  readonly e: number;
  readonly n: number;
  /** Výška v m Bpv bez posunu celého souboru; null = neznámá. */
  readonly z: number | null;
  /** Kód bodu ze seznamu nebo z textu u bodu (ter, hrana, plot…). */
  readonly code?: string;
  readonly from: HeightFrom;
  /** Původní znění výšky v souboru („49.57“). */
  readonly text?: string;
  /** Kde v souřadnicích výkresu leží text, který k bodu přiřadil uživatel; při dalším čtení se spojí znovu. */
  readonly textAt?: readonly [x: number, y: number];
  /** Druhá možná výška u bodu se dvěma texty nebo u dvou bodů na jednom místě. */
  readonly other?: { readonly z: number; readonly text: string };
  /** Výška paty zídky v tomto bodě; `z` je pak její hlava. */
  readonly low?: number;
  readonly issue?: PointIssue;
  /** Obvyklá výška sousedů (m Bpv), když bod nesedí nebo výšku nemá. */
  readonly near?: number;
  /** Chybí = bod je v terénu (má-li výšku). */
  readonly state?: 'waiting' | 'excluded';
  /** Rozhodl uživatel: při Načíst znovu zůstane. */
  readonly checked?: true;
}

/** Význam sloupce seznamu bodů. */
export type ColumnRole = 'no' | 'y' | 'x' | 'z' | 'code' | 'skip';
export const COLUMN_ROLES: readonly ColumnRole[] = ['no', 'y', 'x', 'z', 'code', 'skip'];

/** Význam obsahu hladiny DXF. */
export type LayerRole = 'points' | 'heights' | 'numbers' | 'codes' | 'edges' | 'none';
export const LAYER_ROLES: readonly LayerRole[] = ['points', 'heights', 'numbers', 'codes', 'edges', 'none'];

export type TextAnchor = 'start' | 'mid' | 'end' | 'dot';
export const TEXT_ANCHORS: readonly TextAnchor[] = ['start', 'mid', 'end', 'dot'];

/** Jak se soubor čte; uložené kvůli Načíst znovu. Co chybí, určí program z obsahu. */
export interface SurveyReading {
  readonly format: 'txt' | 'dxf';
  readonly columns?: readonly ColumnRole[];
  /** Role obsahu hladin, klíč „hladina|druh“ (survey/dxf-content.ts). */
  readonly layers?: Readonly<Record<string, LayerRole>>;
  /** Posun textu výšky od bodu v násobcích výšky písma a ve směru textu. */
  readonly offset?: readonly [right: number, up: number];
  /** Od kterého místa textu se posun měří; `dot` = desetinná tečka leží na bodě. */
  readonly anchor?: TextAnchor;
  /** Pořadí souřadnic; chybí = podle velikosti čísel. */
  readonly order?: 'yx' | 'xy';
  /** Kolik metrů přičíst ke zkráceným výškám. */
  readonly base?: number;
  /** Kolik metrů přičíst ke zkráceným nebo místním souřadnicím Y a X. */
  readonly shift?: readonly [y: number, x: number];
  /** Kódy bodů, které do terénu nepatří (střecha, šachta). */
  readonly skipCodes?: readonly string[];
  /** Kódy na stavbě, které program sám vynechává (survey/codes.ts) a uživatel je do terénu vrátil. */
  readonly keepCodes?: readonly string[];
  /** Kódy bodů, které po sobě tvoří terénní hranu. */
  readonly edgeCodes?: readonly string[];
}

/** Zaměření geodeta. */
export interface PointSource {
  readonly id: Id;
  readonly kind: 'points';
  readonly origin: SiteOrigin;
  /** Den vložení RRRR-MM-DD. */
  readonly fetched: string;
  /** Jméno souboru. */
  readonly file: string;
  readonly points: readonly SurveyPoint[];
  /** Posun výšek celého souboru (m), např. −0,40 ze systému Jadran. */
  readonly shiftZ?: number;
  readonly reading: SurveyReading;
}
