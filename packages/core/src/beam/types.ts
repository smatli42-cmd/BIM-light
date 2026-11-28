// Trám (rozhodnutí 11 – Krovy, krok S4a): obecný lineární prvek krovu (krokev, vaznice, sloupek…). Vzor:
// Archicad Beam, Revit Structural Framing, tesařské programy (SEMA, Dietrich's). Uložená je osa ze dvou
// 3D bodů (x, y v půdorysu, z = výška nad úrovní podlaží prvku, základ 12), průřez z typu, natočení kolem
// osy a zarovnání průřezu k ose. Role říká, co prvek v krovu dělá, a určuje třídu IFC.
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';

/** Bod osy: x, y v půdorysu (mm), z = výška nad úrovní podlaží trámu (mm). */
export interface BeamPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Role prvku krovu (tesařské názvosloví). */
export type BeamRole =
  'rafter' | 'wallplate' | 'purlin' | 'post' | 'collar' | 'brace' | 'hip' | 'valley' | 'beam';
export const BEAM_ROLES: readonly BeamRole[] = [
  'rafter',
  'wallplate',
  'purlin',
  'post',
  'collar',
  'brace',
  'hip',
  'valley',
  'beam',
];

export const BEAM_ROLE_NAMES: Readonly<Record<BeamRole, string>> = {
  rafter: 'Krokev',
  wallplate: 'Pozednice',
  purlin: 'Vaznice',
  post: 'Sloupek',
  collar: 'Kleština',
  brace: 'Pásek',
  hip: 'Nárožní krokev',
  valley: 'Úžlabní krokev',
  beam: 'Trám (obecný)',
};

/** Třída a předdefinovaný typ IFC 4 podle role (IfcMemberTypeEnum / IfcBeamTypeEnum / IfcColumnTypeEnum). */
export const BEAM_IFC: Readonly<
  Record<BeamRole, { readonly ifcClass: string; readonly predefined: string }>
> = {
  rafter: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  wallplate: { ifcClass: 'IfcMember', predefined: 'PLATE' },
  purlin: { ifcClass: 'IfcMember', predefined: 'PURLIN' },
  post: { ifcClass: 'IfcColumn', predefined: 'COLUMN' },
  collar: { ifcClass: 'IfcMember', predefined: 'COLLAR' },
  brace: { ifcClass: 'IfcMember', predefined: 'BRACE' },
  hip: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  valley: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  beam: { ifcClass: 'IfcBeam', predefined: 'BEAM' },
};

/** Svislé zarovnání průřezu k ose (Revit z-Justification): osa na horním líci, ve středu, na spodním líci. */
export type BeamVAlign = 'top' | 'center' | 'bottom';
/** Vodorovné zarovnání (Revit y-Justification): osa na levém boku (při pohledu od začátku), ve středu, vpravo. */
export type BeamHAlign = 'left' | 'center' | 'right';
export const BEAM_V_ALIGNS: readonly BeamVAlign[] = ['top', 'center', 'bottom'];
export const BEAM_H_ALIGNS: readonly BeamHAlign[] = ['left', 'center', 'right'];

/** Instance trámu. `generator` (z ElementBase) = vytvořil generátor krovu; `locked` = ručně upraven. */
export interface Beam extends ElementBase {
  readonly category: 'beam';
  readonly role: BeamRole;
  readonly start: BeamPoint;
  readonly end: BeamPoint;
  /** Natočení průřezu kolem osy (°, kladně proti směru hodin při pohledu od konce k začátku). */
  readonly rotation: number;
  readonly vAlign: BeamVAlign;
  readonly hAlign: BeamHAlign;
}

/** Typ trámu = průřez (šířka × výška, mm) + materiál (např. 80/160 C24). */
export interface BeamType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu, např. „T3“. */
  readonly mark: string;
  /** Šířka průřezu (mm) – vodorovný rozměr ležícího trámu. */
  readonly width: number;
  /** Výška průřezu (mm). */
  readonly height: number;
  readonly materialId: Id;
  readonly source?: LibraryRef;
}

/** Nejkratší trám (mm) – kratší osa je chyba zadání (dvojklik na místě). */
export const MIN_BEAM_LENGTH = 10;
/** Rozsah průřezu (mm). */
export const MIN_BEAM_SECTION = 10;
export const MAX_BEAM_SECTION = 2000;
