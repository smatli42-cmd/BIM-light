// Styl čela (navrh-atyp-nabytek-2, A3 bod 5 – A3c): položka knihovny projektu `model.frontStyles` (kopie
// s odkazem na knihovnu, základ 21), kterou přiřadí dvířkům i čelům zásuvek pole čela (`styleId`). Hladké
// čelo, rámové čelo (vlysy, spoj pokosem nebo na čep, výplň deska / sklo / lamely) a celoskleněné čelo.
import type { Id } from '../ids/index.ts';
import type { LibraryRef } from '../model/types.ts';
import type { GlassKind } from './glazing.ts';

/** Spoj vlysů: pokos 45° (vlysy přes celou šířku, zkosené rohy), nebo tupý na čep (vodorovné mezi svislými). */
export type FrontJoint = 'miter' | 'butt';
export const FRONT_JOINTS: readonly FrontJoint[] = ['miter', 'butt'];

/** Výplň rámového čela (v drážce vlysů). */
export type FrontInfill =
  | { readonly kind: 'panel'; readonly thickness: number; readonly materialId?: Id | null }
  | {
      readonly kind: 'glass';
      readonly glass: GlassKind;
      readonly thickness: number;
      readonly materialId?: Id | null;
    }
  | {
      readonly kind: 'slats';
      /** Šířka lamely (mm). */
      readonly width: number;
      /** Mezera mezi lamelami (mm). */
      readonly gap: number;
      readonly thickness: number;
      readonly materialId?: Id | null;
    };
export const INFILL_KINDS = ['panel', 'glass', 'slats'] as const;

/** Rámové čelo: svislé a vodorovné vlysy, spoj, výplň. */
export interface FrameFrontSpec {
  readonly kind: 'frame';
  /** Šířka svislých vlysů (mm). */
  readonly stile: number;
  /** Šířka vodorovných vlysů (mm). */
  readonly rail: number;
  readonly joint: FrontJoint;
  /** Délka čepu vodorovného vlysu u tupého spoje (mm; 0 = bez čepu). */
  readonly tenon: number;
  /** Profil vlysu z knihovny projektu (výpis „profil …“, tvar vlysu front-style-profile.ts). */
  readonly profileId?: Id | null;
  readonly infill: FrontInfill;
}

/** Spec stylu čela (bez jména a id): hladké, rámové, celoskleněné. */
export type FrontStyleSpec =
  | { readonly kind: 'solid' }
  | FrameFrontSpec
  | {
      readonly kind: 'glass';
      readonly glass: GlassKind;
      readonly thickness: number;
      readonly materialId?: Id | null;
    };
export const FRONT_STYLE_KINDS = ['solid', 'frame', 'glass'] as const;

/** Styl čela v projektu. `materialId` = materiál čela a vlysů (null / chybí = materiál role čela). */
export type FrontStyle = FrontStyleSpec & {
  readonly id: Id;
  readonly name: string;
  readonly source?: LibraryRef;
  readonly materialId?: Id | null;
};

/** Drážka pro výplň v rámu (výplň = světlost + 2 × drážka), jako sklo prosklených dvířek E4c. */
export const INFILL_GROOVE = 8;
/** Nejmenší světlost rámu (mm v obou směrech), jinak se čelo kreslí plné. */
export const MIN_OPENING = 20;
