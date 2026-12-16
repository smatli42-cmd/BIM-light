// Profil = průřez z knihovny projektu (navrh-atyp-nabytek-2 3.2; Editor 2D ED5, STAV-editor-2d Rozhodl Code 49;
// základ 21 – kopie s odkazem na knihovnu). Sdílí ho celý program: šatní tyč, vlysy, lišty, hrany desek (A3b).
// Druhy: parametrický (obdélník, kruh, trubka, jekl, ovál, L, U, I – rozměry jsou parametry) a kreslený
// (kresba v bloku účelu Profil, Editor 2D; profil si nese poslední platný obrys odvozený z kresby).
// Souřadnice průřezu v mm: x doprava, y nahoru; `origin` = bod vložení (osa tažení), který jde po dráze dílce.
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

/**
 * Kreslený tvar: kresba bloku `blockId` (účel Profil, mm modelu) a obrys z ní odvozený při posledním
 * Použít (`profile.apply`); prázdný obrys = profil ještě nemá platný tvar.
 */
export interface DrawnShape {
  readonly kind: 'drawn';
  readonly blockId: Id;
  readonly contour: Contour;
}

export type ProfileShape = ParamShape | DrawnShape;

export interface ProfileDef {
  readonly id: Id;
  readonly name: string;
  readonly shape: ProfileShape;
  /** Bod vložení (osa tažení); kreslený = bod vložení bloku při Použít; chybí = střed obalového obdélníku. */
  readonly origin?: Vec2;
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
