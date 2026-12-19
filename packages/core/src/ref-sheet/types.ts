// Podkladový list (navrh-pdf-podklad 4.2): neutrální formát mezi zdrojem (čtečka PDF v mostu MCP, později
// vektorizace skici) a rozborem v jádře. Souřadnice v mm papíru, počátek vlevo dole, osa y nahoru. Jádro list
// jen čte – soubor ani PDF nezná (základy 9, 13). Složka se jmenuje ref-sheet, protože sheet/ jsou výkresové
// listy projektu.
import type { Vec2 } from '../geometry/vec.ts';

/** Úsek cesty ze zdroje: úsečka, nebo kubická Bézierova křivka (c1, c2 = řídicí body). */
export interface RawSeg {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly c1?: Vec2;
  readonly c2?: Vec2;
}

/** Vzhled čáry: hladina (název), barva #rrggbb, tloušťka a čárkování v mm papíru. */
export interface RefStyle {
  readonly layer: string;
  readonly color: string;
  readonly width: number;
  readonly dash: readonly number[] | null;
}

/** Cesta ze zdroje: obrysy (podcesty) jako úseky; fill = vyplněná plocha (šipka kóty, výplň). */
export interface RawPath extends RefStyle {
  readonly paint: 'stroke' | 'fill' | 'both';
  readonly subpaths: readonly (readonly RawSeg[])[];
}

/** Text ze zdroje: počátek účaří, natočení ve stupních, výška a délka v mm papíru. */
export interface RawText {
  readonly layer: string;
  readonly color: string;
  readonly str: string;
  readonly at: Vec2;
  readonly angle: number;
  readonly height: number;
  readonly width: number;
}

export interface RawLayer {
  readonly name: string;
  readonly visible: boolean;
}

/** Stránka tak, jak ji čtečka přečetla (před čištěním). */
export interface RawSheet {
  readonly size: { readonly w: number; readonly h: number };
  /** Hladiny ze zdroje (PDF: volitelný obsah); prázdné = zdroj hladiny nemá. */
  readonly layers: readonly RawLayer[];
  readonly paths: readonly RawPath[];
  readonly texts: readonly RawText[];
  /** Počet rastrových obrázků na stránce (sken, logo). */
  readonly images: number;
}

/** Položka vyčištěného listu – to, na co se AI ptá. Úhly ve stupních, kladné proti směru hodin. */
export type RefItem = RefStyle & { readonly id: number } & (
    | { readonly kind: 'line'; readonly a: Vec2; readonly b: Vec2 }
    | {
        readonly kind: 'arc';
        readonly c: Vec2;
        readonly r: number;
        readonly a: Vec2;
        readonly b: Vec2;
        readonly sweep: number;
      }
    | { readonly kind: 'circle'; readonly c: Vec2; readonly r: number }
    | {
        readonly kind: 'polyline';
        readonly points: readonly Vec2[];
        /** Vyboulení úseků jako BulgePath (0 = úsečka). */
        readonly bulges: readonly number[];
        readonly closed: boolean;
      }
    | { readonly kind: 'curve'; readonly a: Vec2; readonly c1: Vec2; readonly c2: Vec2; readonly b: Vec2 }
    | { readonly kind: 'fill'; readonly points: readonly Vec2[] }
    | {
        readonly kind: 'text';
        readonly str: string;
        readonly at: Vec2;
        readonly angle: number;
        readonly height: number;
        readonly textWidth: number;
      }
  );

export type RefItemKind = RefItem['kind'];

/** Hlášení čištění (4.3): kolik čeho ubylo nebo vzniklo. */
export interface CleanReport {
  readonly segments: number;
  readonly duplicates: number;
  readonly merged: number;
  readonly dashed: number;
  readonly dashPieces: number;
  /** Čárkované oblouky složené z kousků (PM2) a počet těch kousků. */
  readonly dashedArcs: number;
  readonly dashArcPieces: number;
  readonly arcs: number;
  readonly arcsFromLines: number;
  readonly circles: number;
  readonly joined: number;
  /** Kolik textů rozložených na znaky se slepilo (fronta-nalezu-2 PK-3). */
  readonly textsJoined?: number;
  /** Kolik textů dostalo složenou diakritiku (fronta-nalezu-2 PK-12). */
  readonly accentsFixed?: number;
}

/** Vyčištěný list. */
export interface RefSheet {
  readonly size: { readonly w: number; readonly h: number };
  readonly layers: readonly RawLayer[];
  /** true = hladiny ze zdroje; false = hladiny jsou barvy („barva #0000ff“). */
  readonly sourceLayers: boolean;
  readonly items: readonly RefItem[];
  readonly images: number;
  readonly report: CleanReport;
}

/** Nastavení čištění; každý krok jde vypnout (4.3). Tolerance v mm papíru. */
export interface CleanOptions {
  readonly tol?: number;
  readonly duplicates?: boolean;
  readonly merge?: boolean;
  readonly arcs?: boolean;
  readonly dashes?: boolean;
  readonly join?: boolean;
}

/** Obdélník v mm papíru. */
export interface RefRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
