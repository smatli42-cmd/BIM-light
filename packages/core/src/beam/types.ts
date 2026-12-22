// Trám (rozhodnutí 11 – Krovy, krok S4a): obecný lineární prvek krovu (krokev, vaznice, sloupek…). Vzor:
// Archicad Beam, Revit Structural Framing, tesařské programy (SEMA, Dietrich's). Uložená je osa ze dvou
// 3D bodů (x, y v půdorysu, z = výška nad úrovní podlaží prvku, základ 12), průřez z typu, natočení kolem
// osy a zarovnání průřezu k ose. Role říká, co prvek v krovu dělá, a určuje třídu IFC.
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';
import type { BeamProfile } from './profile.ts';

/** Bod osy: x, y v půdorysu (mm), z = výška nad úrovní podlaží trámu (mm). */
export interface BeamPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Role prvku krovu (tesařské názvosloví). */
export type BeamRole =
  | 'rafter'
  | 'wallplate'
  | 'purlin'
  | 'post'
  | 'collar'
  | 'brace'
  | 'hip'
  | 'valley'
  | 'trimmer'
  | 'collarBeam'
  | 'strut'
  | 'beam';
export const BEAM_ROLES: readonly BeamRole[] = [
  'rafter',
  'wallplate',
  'purlin',
  'post',
  'collar',
  'brace',
  'hip',
  'valley',
  'trimmer',
  'collarBeam',
  'strut',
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
  trimmer: 'Výměna',
  collarBeam: 'Hambalek',
  strut: 'Vzpěra',
  beam: 'Trám (obecný)',
};

/** Třída a předdefinovaný typ IFC 4 podle role (IfcMemberTypeEnum / IfcBeamTypeEnum / IfcColumnTypeEnum). */
export const BEAM_IFC: Readonly<
  Record<BeamRole, { readonly ifcClass: BeamIfcClass; readonly predefined: string }>
> = {
  rafter: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  wallplate: { ifcClass: 'IfcMember', predefined: 'PLATE' },
  purlin: { ifcClass: 'IfcMember', predefined: 'PURLIN' },
  post: { ifcClass: 'IfcColumn', predefined: 'COLUMN' },
  collar: { ifcClass: 'IfcMember', predefined: 'COLLAR' },
  brace: { ifcClass: 'IfcMember', predefined: 'BRACE' },
  hip: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  valley: { ifcClass: 'IfcMember', predefined: 'RAFTER' },
  trimmer: { ifcClass: 'IfcMember', predefined: 'MEMBER' },
  collarBeam: { ifcClass: 'IfcMember', predefined: 'COLLAR' },
  strut: { ifcClass: 'IfcMember', predefined: 'STRUT' },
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
  /** Uložené umístění (sleduje hostitele): pozednice na koruně zdi, vaznice pod krokvemi; ruční posun ho zruší. */
  readonly place?: BeamPlace;
  /** Zakončení začátku a konce (chybí = kolmo k ose). */
  readonly startCut?: BeamEndCut;
  readonly endCut?: BeamEndCut;
}

/** Umístění trámu navázané na jiný prvek (metody nástroje Trám v půdorysu, požadavek uživatele 2026-11-28). */
export type BeamPlace =
  /** Na koruně zdi: výška z vršku stěny, poloha k vnějšímu / vnitřnímu líci nebo na střed. */
  | {
      readonly kind: 'wall';
      readonly wallId: Id;
      readonly align: WallPlateAlign;
      /** Přesah konce za vnitřní líc vyšší navazující stěny (štítu) do zdi, mm (chybí = 0). */
      readonly overhang?: number;
    }
  /** Pod krokvemi: horní líc na spodním líci nosné vrstvy střechy (referenční rovina). */
  | { readonly kind: 'underRoof'; readonly roofId: Id }
  /**
   * Pásek mezi sloupkem a vaznicí (připomínka uživatele 2026-11-29 – pásek je parametrický): ve svislé rovině
   * vaznice na střed sloupku, strana +1 / −1 po vaznici, úhel od vodorovné (°) a výška spodní hrany pásku na
   * líci sloupku nad podlažím sloupku (mm; pokyn uživatele 2026-11-30, dřív vzdálenost spoje `arm` – migrace
   * 53 → 54). Horní konec se dopočítá k vaznici; posun sloupku nebo vaznice pásek přepočítá.
   */
  | {
      readonly kind: 'brace';
      readonly postId: Id;
      readonly purlinId: Id;
      readonly side: 1 | -1;
      readonly angle: number;
      readonly footHeight: number;
    }
  /** Fošna párové kleštiny mezi krokvemi: výška osy nad podlažím první krokve, strana páru +1 / −1. */
  | {
      readonly kind: 'collar';
      readonly rafterIds: readonly [Id, Id];
      readonly z: number;
      readonly side: 1 | -1;
    }
  /** Výměna mezi krokvemi: místo na první krokvi (bod půdorysu, promítne se na její osu). */
  | {
      readonly kind: 'trimmer';
      readonly rafterIds: readonly [Id, Id];
      readonly at: { readonly x: number; readonly y: number };
    };
/** Druhy umístění vázaného na jiné prvky krovu (pásek, kleština, výměna) – dají se upravit parametry. */
export const MEMBER_PLACES = ['brace', 'collar', 'trimmer'] as const;
export type WallPlateAlign = 'outer' | 'inner' | 'center';
export const WALL_PLATE_ALIGNS: readonly WallPlateAlign[] = ['outer', 'inner', 'center'];

/**
 * Zakončení konce trámu (tesařský řez; Archicad „řez konce“, Revit Cut / Join): kolmo k ose, svisle
 * (olovnicový řez – krokev u hřebene, okap), vodorovně, pod úhlem od kolmého řezu (°, kolem příčné osy
 * průřezu), nebo oříznout k líci jiného trámu / k líci desky (sloupek k vaznici a stropu, krokev ke krokvi).
 * Rovina řezu prochází koncem osy; „k prvku“ trám prodlouží / zkrátí k nejbližšímu líci prvku.
 */
export type BeamEndCut =
  | { readonly kind: 'square' }
  | { readonly kind: 'vertical' }
  | { readonly kind: 'horizontal' }
  | { readonly kind: 'angle'; readonly angle: number }
  | {
      readonly kind: 'element';
      readonly elementId: Id;
      /** Ke kterému líci: nejbližšímu (výchozí) nebo vzdálenějšímu (trám prochází přes druhý – tupý spoj). */
      readonly side?: 'near' | 'far';
    }
  /** Podle střechy: okap (řez podle úhlu okapu střechy), štít, hřeben, nároží, úžlabí – nejbližší hrana. */
  | { readonly kind: 'roof'; readonly roofId: Id }
  /** K rovině střechy (spodní líc krokví = referenční rovina) – sloupek, pásek. */
  | { readonly kind: 'roofPlane'; readonly roofId: Id }
  /** Pokos do rohu s jiným trámem: rovina v ose úhlu obou os (Spojit prvky – do rohu). */
  | { readonly kind: 'miter'; readonly elementId: Id };
export type BeamEndCutKind = BeamEndCut['kind'];
export const BEAM_END_CUTS: readonly BeamEndCutKind[] = [
  'square',
  'vertical',
  'horizontal',
  'angle',
  'element',
  'roof',
  'roofPlane',
  'miter',
];
export const BEAM_END_CUT_NAMES: Readonly<Record<BeamEndCutKind, string>> = {
  square: 'kolmo k ose',
  vertical: 'svisle',
  horizontal: 'vodorovně',
  angle: 'pod úhlem',
  element: 'oříznout k prvku',
  roof: 'podle střechy',
  roofPlane: 'k rovině střechy',
  miter: 'pokos do rohu',
};

/** Výchozí zarovnání osy při kreslení podle role: krokve po spodním líci (leží na vaznicích, kreslí se
 * po spodní hraně nosné vrstvy střechy), pozednice spodní líc na zdivu, vaznice horní líc pod krokvemi,
 * ostatní střed. */
export const DEFAULT_V_ALIGN: Readonly<Record<BeamRole, BeamVAlign>> = {
  rafter: 'bottom',
  hip: 'bottom',
  valley: 'bottom',
  wallplate: 'bottom',
  trimmer: 'bottom',
  purlin: 'top',
  post: 'center',
  collar: 'center',
  brace: 'center',
  collarBeam: 'center',
  strut: 'center',
  beam: 'center',
};

/**
 * Výchozí zakončení konce v typu trámu. Vztah (k prvku, ke střeše, pokos) nese jen druh; k čemu, najde nový trám
 * u svého konce (beam/type-defaults.ts).
 */
export interface BeamTypeCut {
  readonly kind: BeamEndCutKind;
  /** Úhel od kolmého řezu (°, jen `angle`). */
  readonly angle?: number;
}
/** Třída IFC typu (s příponou Type); u prvku v krovu ji jinak určuje role. */
export type BeamIfcClass = 'IfcBeam' | 'IfcMember' | 'IfcColumn';
export const BEAM_IFC_CLASSES: readonly BeamIfcClass[] = ['IfcBeam', 'IfcMember', 'IfcColumn'];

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
  /** Tvar průřezu (K3, migrace 50 → 51): obdélník, jekl, I, U, L; rozměry b × h = šířka × výška. */
  readonly profile: BeamProfile;
  readonly materialId: Id;
  /** Popis do výpisu (chybí = název a průřez) a třída IFC (chybí = podle prvku krovu). */
  readonly description?: string;
  readonly ifcClass?: BeamIfcClass;
  /** Výchozí hodnoty nově kreslených trámů: zakončení (chybí = kolmo) a prvek krovu (chybí = podle nástroje). */
  readonly startCut?: BeamTypeCut;
  readonly endCut?: BeamTypeCut;
  readonly role?: BeamRole;
  readonly source?: LibraryRef;
}

/** Nejkratší trám (mm) – kratší osa je chyba zadání (dvojklik na místě). */
export const MIN_BEAM_LENGTH = 10;
/** Rozsah průřezu (mm). */
export const MIN_BEAM_SECTION = 10;
export const MAX_BEAM_SECTION = 2000;
