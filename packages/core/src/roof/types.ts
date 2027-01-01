// Střecha (rozhodnutí 11, schválený návrh S1 2026-11-28): vícerovinná střecha jako v Archicadu.
// Uložený je jen obrys referenční čáry a u každé hrany sklon / štít a přesah; roviny, hřebeny, nároží
// a úžlabí se vždy počítají (roof/skeleton.ts). Referenční rovina = spodní líc nosné vrstvy skladby
// (krokve s izolací), referenční čára = obrys střechy v této rovině (typicky vnější líc zdi = pozednice).
// IFC: IfcRoof (export až S3).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';

/** Druh hrany obrysu: sklon (okap), štít (svislá rovina), polovalba (štít do výšky zlomu, nad ním valba). */
export type RoofEdgeKind = 'slope' | 'gable' | 'halfhip';
export const ROOF_EDGE_KINDS: readonly RoofEdgeKind[] = ['slope', 'gable', 'halfhip'];

/** Hrana obrysu `outline[i] → outline[i+1]`. */
export interface RoofEdge {
  readonly kind: RoofEdgeKind;
  /** Sklon roviny ve stupních (jen `slope`; u štítu se pamatuje pro přepnutí zpět). */
  readonly slope: number;
  /** Přesah vodorovně za referenční čáru (mm), u štítu přesah štítu. */
  readonly overhang: number;
  /** Polovalba: výška zlomu nad referenční čárou (mm) – do ní štít, nad ní valba se sklonem `slope`. */
  readonly breakHeight?: number;
}

/** Úhel řezu okapu (Ardit „Úhel okapu“): svisle, kolmo k rovině, vodorovně. */
export type EaveCut = 'vertical' | 'perpendicular' | 'horizontal';
export const EAVE_CUTS: readonly EaveCut[] = ['vertical', 'perpendicular', 'horizontal'];

/** Instance střechy. */
export interface Roof extends ElementBase {
  readonly category: 'roof';
  /** Obrys referenční čáry proti směru hodin, bez opakování prvního bodu. */
  readonly outline: readonly Vec2[];
  /** Hrany obrysu, `edges[i]` = úsečka `outline[i] → outline[i+1]`. */
  readonly edges: readonly RoofEdge[];
  /** Výška referenční čáry nad úrovní podlaží (mm, základ 12). */
  readonly refOffset: number;
  readonly eaveCut: EaveCut;
  /**
   * Napojení na jinou střechu (Revit *Join Roof*): hrana obrysu `edge` končí na horním líci roviny `plane`
   * střechy `roofId` – vrstvy se k němu seříznou (střecha vikýře na hlavní střeše, bez klínu a překryvu).
   */
  readonly joinRoof?: RoofJoin;
  /** Dutý bedněný okap jen této střechy (okap vikýře, roof-overhang/hollow.ts); chybí = podbití podle typu střechy. */
  readonly hollowEave?: HollowEaveSettings;
}

/** Dutý bedněný okap: výška čela, tloušťka prken; `materialId` null = jako podbití typu střechy (bez něj Dřevo). */
export interface HollowEaveSettings {
  readonly height: number;
  readonly thickness: number;
  readonly materialId: Id | null;
}
export const DEFAULT_HOLLOW_HEIGHT = 300;
export const DEFAULT_HOLLOW_BOARD = 20;

export interface RoofJoin {
  readonly roofId: Id;
  readonly plane: number;
  readonly edge: number;
  /**
   * Napojení v hřebeni (vikýř na hřeben): `plane` je protější rovina za hřebenem, `under` rovina pod vikýřem.
   * Hrana se s protější rovinou spojí jako hřeben sedlové střechy (všechny vrstvy pokosem), bez zlomu.
   */
  readonly under?: number;
}

/** Typ střechy: skladba (sdílená, „použít pro střechu“) + značka. Vrstvy skladby odspodu nahoru. */
export interface RoofType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu, např. „R1“. */
  readonly mark: string;
  readonly compositionId: Id;
  readonly source?: LibraryRef;
  /** Přesah: hranice a podbití okapu a štítu (roof-overhang/); bez hodnoty hranice v líci, bez podbití. */
  readonly overhang?: RoofOverhang;
  /** Čelní prkno a okapní žlab po hraně střechy (P3, roof-edge/); bez hodnoty žádné. */
  readonly edgeProfiles?: RoofEdgeProfiles;
}

/** Čelní prkno (Revit *Fascia*): svislé prkno na čele krokví, okap nebo okap i štít. */
export interface Fascia {
  readonly materialId: Id;
  readonly thickness: number;
  readonly height: number;
  readonly edges: 'eave' | 'eave-gable';
}

/** Okapní žlab (Revit *Gutter*): půlkruhový nebo hranatý, velikost = průměr / šířka žlabu (mm). */
export interface Gutter {
  readonly materialId: Id;
  readonly shape: 'half' | 'box';
  readonly size: number;
}
export const GUTTER_SIZES: readonly number[] = [100, 125, 150];

export interface RoofEdgeProfiles {
  readonly fascia: Fascia | null;
  readonly gutter: Gutter | null;
}

/** Podbití přesahu: materiál, tloušťka, rovnoběžně s krokvemi (pod nimi), vodorovně nebo dutý bedněný okap. */
export interface Soffit {
  readonly materialId: Id;
  readonly thickness: number;
  readonly placement: SoffitPlacement;
  /** Dutý bedněný okap (`hollow`): výška čela (mm); spodek podhledu se z ní dopočítá. */
  readonly height?: number;
}

export type SoffitPlacement = 'parallel' | 'horizontal' | 'hollow';
export const SOFFIT_PLACEMENTS: readonly SoffitPlacement[] = ['parallel', 'horizontal', 'hollow'];

/**
 * Přesah střechy jen z části skladby (pokyn uživatele 2026-12-01): hranice přesahu = svislá rovina nad
 * referenční čárou (vnější líc zdi) posunutá o `offset` ven (+) / dovnitř (−); podbití okapu a štítu.
 */
export interface RoofOverhang {
  readonly offset: number;
  /** Šířka krajní krokve v přesahu štítu (mm, P4); bez hodnoty 80, má-li střecha krov, šířka jeho krokví. */
  readonly rafterWidth?: number;
  readonly eave: Soffit | null;
  readonly gable: Soffit | null;
}

/** Předvolby tvaru (jen předvyplní hrany): pultová, sedlová, valbová, polovalbová. */
export type RoofShape = 'shed' | 'gable' | 'hip' | 'halfhip';
export const ROOF_SHAPES: readonly RoofShape[] = ['shed', 'gable', 'hip', 'halfhip'];

export const DEFAULT_ROOF_SLOPE = 35;
/** Výchozí výška zlomu polovalby nad ref. čárou (mm), když ji předvolba nespočítá. */
export const DEFAULT_BREAK_HEIGHT = 1500;
export const DEFAULT_ROOF_OVERHANG = 500;
/** Výchozí výška referenční čáry nad podlahou (Ardit 3000 = konstrukční výška podlaží). */
export const DEFAULT_ROOF_REF = 3000;
/** Rozsah sklonu (°): pod 1° by hřeben utekl do nekonečna, nad 85° je to stěna. */
export const MIN_ROOF_SLOPE = 1;
export const MAX_ROOF_SLOPE = 85;
export const MAX_ROOF_OVERHANG = 3000;
