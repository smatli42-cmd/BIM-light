// Zábradlí (katalog-schodiste-zabradli.md část 6, etapa S3; rozhodnutí prvky stavby 7). Samostatný prvek
// (IfcRailing) s trasou z úseků; úsek je hostovaný (strana schodiště, hrana desky) nebo volný. Hostovaný úsek
// se počítá z hostitele (základ 4, Archicad asociativní zábradlí) – při změně schodiště nebo desky jde trasa
// za ním. Typ (IfcRailingType) nese madlo, sloupky a výplň; výška madla je instance (null = podle ČSN 74 3305
// z volné hloubky spočtené z modelu). Normová pravidla jsou data v projektu „k ověření“ (jako schodiště).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** Strana schodiště ve směru výstupu. */
export type RailingSide = 'left' | 'right';
export const RAILING_SIDES: readonly RailingSide[] = ['left', 'right'];

/**
 * Úsek trasy. `stair` = okraj ramen a podest jedné strany (souvisle přes ramena i podesty), `slab-edge` = hrana
 * obrysu desky od vrcholu `from` po vrchol `to` (proti směru hodinových ručiček, from = to → dokola),
 * `free` = lomená čára v podlaží (spodek = podlaží + baseOffset).
 */
export type RailingSegment =
  | { readonly kind: 'stair'; readonly stairId: Id; readonly side: RailingSide }
  | { readonly kind: 'slab-edge'; readonly slabId: Id; readonly from: number; readonly to: number }
  | { readonly kind: 'free'; readonly points: readonly Vec2[] };

export const RAILING_SEGMENT_KINDS = ['stair', 'slab-edge', 'free'] as const;

import type { PostProfile, RailProfile } from './profiles.ts';
export type { PostProfile, RailProfile } from './profiles.ts';

export interface RailingTopRail {
  readonly profile: RailProfile;
  /** Šířka (u kruhu průměr) a výška průřezu (mm). */
  readonly width: number;
  readonly depth: number;
  readonly materialId: Id | null;
}

/** Kotvení sloupku: na nášlap shora, nebo z boku do schodnice / čela desky (Revit Baluster Placement). */
export type RailingPostMount = 'top' | 'side';
export const RAILING_POST_MOUNTS: readonly RailingPostMount[] = ['top', 'side'];

/** Místo sloupku na stupni – na každém stupni se sloupkem stejné (Revit „Baluster per tread“). */
export type RailingPostOnTread = 'front' | 'middle' | 'back';
export const RAILING_POST_ON_TREAD: readonly RailingPostOnTread[] = ['front', 'middle', 'back'];

export interface RailingPosts {
  /** Profil sloupku (jekl, trubka, plochá ocel, dřevěný hranol). */
  readonly profile: PostProfile;
  /** Průřez sloupku (mm; šířka podél trasy, výška napříč); 0 = bez sloupků (celoskleněné). */
  readonly width: number;
  readonly depth: number;
  /** Největší rozteč sloupků (mm); sloupky jsou na začátku, konci a v každém lomu trasy (rozhodnutí 7). */
  readonly spacing: number;
  readonly materialId: Id | null;
  readonly mount: RailingPostMount;
  readonly onTread: RailingPostOnTread;
  /** Délka kotvení z boku pod nášlap (mm). */
  readonly anchor: number;
}

/** Výplň (mřížka polí mezi sloupky, základ 18): svislé pruty, vodorovná lanka, sklo, plech, žádná. */
export type RailingInfillKind = 'bars' | 'cables' | 'glass' | 'panel' | 'none';
export const RAILING_INFILLS: readonly RailingInfillKind[] = ['bars', 'cables', 'glass', 'panel', 'none'];

export interface RailingInfill {
  readonly kind: RailingInfillKind;
  /** Pruty: světlá mezera mezi pruty; lanka: rozteč lanek (mm). */
  readonly spacing: number;
  /** Průřez prutu / průměr lanka / tloušťka skla nebo plechu (mm). */
  readonly size: number;
  /** Spodní mezera nad nášlapem (mm). */
  readonly bottomGap: number;
  readonly materialId: Id | null;
}

/** Zakončení madla na koncích trasy (Ardit „zakončení madla“): rovně, nebo ohyb dolů. */
export type RailingEnd = 'straight' | 'down';

/** Typ zábradlí (IfcRailingType). */
export interface RailingType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu (Z1, Z2…). */
  readonly mark: string;
  readonly topRail: RailingTopRail;
  readonly posts: RailingPosts;
  readonly infill: RailingInfill;
  /** Přesah madla na začátku a na konci trasy (mm, vodorovně); z typu jen na koncích na rameni schodiště. */
  readonly extensionStart: number;
  readonly extensionEnd: number;
  readonly end: RailingEnd;
  /** Popis do výpisu (chybí = název typu). */
  readonly description?: string;
  readonly source?: { readonly libraryId: string; readonly itemId: string; readonly version: number };
}

/** Sada pravidel ČSN 74 3305 Ochranná zábradlí (hodnoty z druhotných zdrojů, `verified` po kontrole). */
export interface RailingRules {
  readonly id: Id;
  readonly key?: string;
  readonly name: string;
  readonly source: string;
  readonly verified: boolean;
  /** Zábradlí je potřeba nad volnou hloubkou (mm). */
  readonly requiredFrom: number;
  /** Snížená výška (mm) do volné hloubky depthLow. */
  readonly heightLow: number;
  readonly depthLow: number;
  /** Základní výška (mm) do volné hloubky depthHigh. */
  readonly height: number;
  readonly depthHigh: number;
  /** Zvýšená výška nad depthHigh (mm). */
  readonly heightHigh: number;
  /** Největší mezera výplně a spodní mezera (koule Ø, mm). */
  readonly gapMax: number;
  /** Výplň nesmí být lezitelná (kde se pohybují děti) – vodorovné příčle a lanka jsou výstraha. */
  readonly nonClimbable: boolean;
  /** Nejmenší přesah madla za první a poslední stupeň (ČSN 73 4130, mm). */
  readonly extensionMin: number;
}

/** Zábradlí (IfcRailing); kategorie `railing`. */
export interface Railing {
  readonly id: Id;
  readonly ifcClass: 'IfcRailing';
  readonly category: 'railing';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  /** Podlaží (u schodiště podlaží nástupu, u desky podlaží desky). */
  readonly storeyId: Id;
  readonly typeId: Id;
  /** Úseky trasy v pořadí; konce sousedních úseků se spojí. */
  readonly segments: readonly RailingSegment[];
  /** Odsazení osy od okraje hostitele dovnitř (mm; volný úsek leží přesně na čáře). */
  readonly offset: number;
  /** Spodek volného úseku nad podlažím (mm). */
  readonly baseOffset: number;
  /** Výška madla nad nášlapem / přední hranou stupně (mm); null = podle ČSN 74 3305 z volné hloubky. */
  readonly height: number | null;
  /** Sada pravidel ČSN 74 3305. */
  readonly rulesId: Id;
  /** Přesah madla na začátku / konci (mm); null = z typu (jen na rameni schodiště), číslo platí na každém konci. */
  readonly extensionStart: number | null;
  readonly extensionEnd: number | null;
  /** Prodloužení (+) / zkrácení (−) trasy na začátku / konci (mm po trase; úchopy konců, Revit tažení konce). */
  readonly extendStart: number;
  readonly extendEnd: number;
}
