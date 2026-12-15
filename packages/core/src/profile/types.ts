// Profil = průřez z knihovny projektu (navrh-atyp-nabytek-2 3.2, Rozhodl Code 4; základ 21 – kopie s odkazem
// na knihovnu). Sdílí ho celý program: šatní tyč (A3a), vlysy, lišty, hrany desek (A3b, A3c), později trámy.
// Druhy: parametrický (obdélník, kruh, trubka, jekl, ovál, L, U, I – rozměry jsou parametry) a kreslený
// (uzavřený obrys z úseček a oblouků + otvory, nakreslený v editoru profilu). Souřadnice průřezu v mm:
// x doprava, y nahoru; `origin` = bod vložení (osa tažení), který jde po dráze dílce.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LibraryRef } from '../model/types.ts';

/**
 * Uzavřený obrys: body a vyboulení úseků (úsek i z bodu i do bodu i + 1, poslední do prvního;
 * `bulges[i]` = tan(středový úhel / 4), 0 = úsečka – jako 2D kresba, IfcIndexedPolyCurve). Otvory bez otvorů.
 */
export interface Contour {
  readonly points: readonly Vec2[];
  readonly bulges: readonly number[];
  readonly holes?: readonly Contour[];
}

export type ProfileForm = 'rect' | 'round' | 'tube' | 'rhs' | 'oval' | 'l' | 'u' | 'i';

/** Parametrický tvar: druh a rozměry (b šířka, h výška, d průměr, t stěna, tw stojina, tf pásnice). */
export interface ParamShape {
  readonly kind: 'param';
  readonly form: ProfileForm;
  readonly dims: Readonly<Record<string, number>>;
}

/** Kreslený tvar: obrys s otvory (editor profilu). */
export interface DrawnShape {
  readonly kind: 'drawn';
  readonly contour: Contour;
}

export type ProfileShape = ParamShape | DrawnShape;

/** Odkaz konce kóty na vrchol obrysu: kruh 0 = vnější obrys, 1… = otvory. */
export interface VertexRef {
  readonly ring: number;
  readonly index: number;
}

/**
 * Řídicí kóta kresleného profilu (3.2 – kóty v profilu jsou řídicí): vzdálenost dvou vrcholů ve směru `dir`.
 * Nové číslo posune vrchol `b` a všechny vrcholy za středem kóty na jeho straně (protažení, Revit Stretch).
 */
export interface ProfileDim {
  readonly id: string;
  readonly a: VertexRef;
  readonly b: VertexRef;
  readonly dir: 'x' | 'y';
  /** Poloha kótovací čáry: souřadnice kolmo ke `dir` = souřadnice bodu `a` + offset (mm). */
  readonly offset: number;
}

export interface ProfileDef {
  readonly id: Id;
  readonly name: string;
  readonly shape: ProfileShape;
  /** Bod vložení (osa tažení) v souřadnicích průřezu; chybí = střed obalového obdélníku. */
  readonly origin?: Vec2;
  /** Řídicí kóty kresleného profilu. */
  readonly dims?: readonly ProfileDim[];
  /** Šablona, ze které profil vznikl (základ 21). */
  readonly source?: LibraryRef;
}

/** Obalový obdélník (mm). */
export interface Box2 {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
