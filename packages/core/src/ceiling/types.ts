// Podhled (návrh podhledů, etapy P1 a P2): prvek vlastní kategorie, IFC IfcCovering CEILING. Drží obrys místnosti
// (počítá se, neukládá), nebo má vlastní obrys. Základní úroveň = výška a typ podhledu; další úrovně, hrany,
// ukončení u stěn a rastr kazet přijdou jako přídavná pole (P3+). Kdo potřebuje plochy, čte je z regions.ts.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';

/** Výška spodního líce tak, jak ji uživatel zadal: světlá výška od podlahy, nebo snížení pod stropem (mm). */
export interface CeilingHeight {
  readonly from: 'floor' | 'slab';
  readonly value: number;
}

export type CeilingOutline =
  /** Obrys místnosti od líce k líci, i s ostrovy; po změně stěn se přepočítá. */
  | { readonly kind: 'room'; readonly roomId: Id }
  /** Vlastní obrys (ručně nakreslený, nebo po vypnutí vazby na místnost). */
  | {
      readonly kind: 'own';
      readonly points: readonly Vec2[];
      readonly holes?: readonly (readonly Vec2[])[];
    };

export interface Ceiling extends ElementBase {
  readonly category: 'ceiling';
  readonly outline: CeilingOutline;
  readonly height: CeilingHeight;
}

export const CEILING_GRID_KINDS = ['single', 'double', 'timber', 'span', 'tee'] as const;
export type CeilingGridKind = (typeof CEILING_GRID_KINDS)[number];
export const CEILING_HANGERS = ['direct', 'nonius', 'wire'] as const;
export type CeilingHanger = (typeof CEILING_HANGERS)[number];
export const CEILING_FINISHES = ['Q2', 'Q3', 'Q4'] as const;
export type CeilingFinish = (typeof CEILING_FINISHES)[number];

/** Rošt podhledu: jen pro řez a popis, jednotlivé profily se nemodelují. */
export interface CeilingGrid {
  readonly kind: CeilingGridKind;
  /** Rozteč nosných profilů (mm). */
  readonly spacing: number;
  readonly hanger: CeilingHanger;
  /** Rozteč závěsů po délce profilu (mm). */
  readonly hangerSpacing: number;
}

/** Vrstva skladby podhledu, zdola nahoru (první = viditelná). */
export interface CeilingTypeLayer {
  readonly name: string;
  readonly materialId: Id;
  readonly thickness: number;
}

/** Viditelné dělení plochy: kazety v rastru, nebo lamely s mezerou (mm). */
export type CeilingPanel =
  | { readonly kind: 'tile'; readonly width: number; readonly length: number }
  | { readonly kind: 'slat'; readonly width: number; readonly gap: number };

/** Typ podhledu (skladba PO1…). */
export interface CeilingType {
  readonly id: Id;
  readonly mark: string;
  readonly name: string;
  /** Krátká míra na dlaždici („12,5 mm“, „2 × 12,5 mm“). */
  readonly size: string;
  readonly layers: readonly CeilingTypeLayer[];
  readonly grid: CeilingGrid;
  /** Tmelení sádrokartonu; chybí = skladba se netmelí (kazety, lamely). */
  readonly finish?: CeilingFinish;
  readonly panel?: CeilingPanel;
  /** Nejmenší snížení pod stropem, do kterého se vejde rošt i desky (mm). */
  readonly minDrop: number;
  readonly source?: LibraryRef;
}

/** Meze zadání výšky (mm): světlá výška od podlahy a snížení pod stropem. */
export const MIN_CLEAR_HEIGHT = 2000;
export const MIN_CEILING_DROP = 30;
export const MAX_CEILING_DROP = 800;
/** Výchozí snížení pod stropem nového podhledu (mm). */
export const DEFAULT_CEILING_DROP = 150;
