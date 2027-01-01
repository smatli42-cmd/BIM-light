// Podhled (návrh podhledů, etapy P1 až P3): prvek vlastní kategorie, IFC IfcCovering CEILING. Drží obrys místnosti
// (počítá se, neukládá), nebo má vlastní obrys. Základní úroveň = výška a typ podhledu, další úrovně jsou `levels`.
// Svislá čela se neukládají (edges.ts), jen volba jejich tvaru (`edges`, `wallEdges`; edge-types.ts, P4).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase, LibraryRef } from '../model/types.ts';
import type { FaceSide } from '../covering/types.ts';

/** Výška spodního líce tak, jak ji uživatel zadal: světlá výška od podlahy, nebo snížení pod stropem (mm). */
export interface CeilingHeight {
  readonly from: 'floor' | 'slab';
  readonly value: number;
}

/** Obrys z úseček a oblouků; oblouk se ukládá jako oblouk (vyboulení úseku), zaoblení rohů jedním číslem. */
export interface CeilingRing {
  readonly points: readonly Vec2[];
  /** Vyboulení úseku i (tan čtvrtiny úhlu, kladné = proti směru hodin); chybí = samé úsečky. */
  readonly bulges?: readonly number[];
  /** Poloměr rohů (mm); roh na líci stěny nebo na okraji podhledu zůstane ostrý. */
  readonly radius?: number;
}

/** Roh podhledu vikýře, nad kterým je čelo až k šikmině střechy. */
export interface CeilingRise {
  readonly at: Vec2;
  /** Výška čela nad spodním lícem podhledu (mm). */
  readonly rise: number;
}

export type CeilingOutline =
  /** Obrys místnosti od líce k líci, i s ostrovy; po změně stěn se přepočítá. */
  | { readonly kind: 'room'; readonly roomId: Id }
  /** Vlastní obrys (ručně nakreslený, nebo po vypnutí vazby na místnost). */
  | ({
      readonly kind: 'own';
      readonly holes?: readonly (readonly Vec2[])[];
      /**
       * Jen rovný podhled vikýře (dormer/flat-ceiling.ts): obrys končí přesně u bočnic a šikminy, střechou se neořezává.
       * Čelo má jen strana u uvedených rohů, v rohu bez záznamu začíná od nuly. Ruční změna obrysu údaj zruší.
       */
      readonly rises?: readonly CeilingRise[];
    } & CeilingRing);

export const CEILING_LEVEL_KINDS = ['band', 'drop', 'island', 'raise'] as const;
/** Pás po obvodu, sníženina, ostrůvek, zvýšený střed: předvolba tvaru a výšky, počítají se stejně. */
export type CeilingLevelKind = (typeof CEILING_LEVEL_KINDS)[number];

export type CeilingLevelShape =
  /** Pás podél vnějšího obrysu podhledu: má jen šířku, obrysu se přizpůsobí sám. */
  | { readonly kind: 'band'; readonly width: number }
  /** Vlastní obrys; mimo podhled se ořízne. Strana na líci stěny jde se stěnou (level-follow.ts). */
  | ({ readonly kind: 'own' } & CeilingRing);

export const CEILING_GRID_STARTS = ['center', 'corner'] as const;
/** Odkud se klade rastr úrovně: od středu s krajem nejméně půl kazety, nebo od levého horního rohu. */
export type CeilingGridStart = (typeof CEILING_GRID_STARTS)[number];

/** Úroveň podhledu v jiné výšce než základní. Později přidaná překrývá dřívější. */
export interface CeilingLevel {
  readonly id: Id;
  readonly kind: CeilingLevelKind;
  readonly name: string;
  readonly shape: CeilingLevelShape;
  readonly height: CeilingHeight;
  /** Vlastní skladba; chybí = stejná jako podhled. */
  readonly typeId?: Id;
  /** Počátek rastru kazet nebo lamel; chybí = od středu. */
  readonly gridStart?: CeilingGridStart;
}

/** Úroveň pod všemi ostatními (výška a typ samotného podhledu). */
export const BASE_LEVEL = 'base';
export const BASE_LEVEL_NAME = 'Základní';

/** Šířka pásu a nejmenší rozměr ostatních úrovní (mm). */
export const BAND_WIDTH = { min: 100, max: 2000, standard: 500 } as const;
export const MIN_LEVEL_SIZE = 200;

/** Druhá strana hrany, když to není úroveň téhož podhledu: volný okraj ke stropu, sousední podhled. */
export const FREE_EDGE = 'free';
export const NEXT_CEILING = 'next';

/** Tvar čela mezi dvěma úrovněmi (na pořadí `a`, `b` nezáleží); chybí = rovné čelo. */
export interface CeilingEdgeUse {
  readonly a: Id;
  readonly b: Id;
  readonly edgeTypeId: Id;
  /** Výjimka jen pro úsek hranice, který leží u bodu; chybí = celá hranice. */
  readonly at?: Vec2;
}

/** Ukončení u stěny; `wallId` null = všechny stěny bez vlastní volby, chybí = zatmelené ke stěně. */
export interface CeilingWallUse {
  readonly wallId: Id | null;
  /** Jen jedna strana stěny (stěna uvnitř místnosti má obě). */
  readonly side?: FaceSide;
  readonly edgeTypeId: Id;
}

export const CEILING_JOINTS = ['flex', 'round', 'shadow'] as const;
/** Provedení zlomu: pružný roh, oblý, stínová spára. */
export type CeilingJoint = (typeof CEILING_JOINTS)[number];

/** Podhled v podkroví: vodorovná část ve výšce podhledu, pod ní šikminy po krokvích a kolínka (attic.ts). */
export interface CeilingAttic {
  /** Kolmo od spodního líce střechy k viditelnému líci šikminy (mm); chybí = rošt a desky skladby. */
  readonly gap?: number;
  /** Šikminy až do hřebene, bez vodorovné části. */
  readonly ridge?: true;
  /** Zlom šikminy a stropu, šikminy a kolínka; chybí = pružný roh. */
  readonly flatJoint?: CeilingJoint;
  readonly kneeJoint?: CeilingJoint;
}

export interface Ceiling extends ElementBase {
  readonly category: 'ceiling';
  readonly outline: CeilingOutline;
  readonly height: CeilingHeight;
  /** Počátek rastru základní úrovně; chybí = od středu. */
  readonly gridStart?: CeilingGridStart;
  /** Další úrovně zdola v pořadí překrytí; chybí = podhled v jedné výšce. */
  readonly levels?: readonly CeilingLevel[];
  readonly edges?: readonly CeilingEdgeUse[];
  readonly wallEdges?: readonly CeilingWallUse[];
  /** Vede po šikminách střechy; chybí = končí tam, kde je střecha níž. */
  readonly attic?: CeilingAttic;
}

/** Všechny typy, které podhled používá (základní úroveň první). */
export const ceilingTypeIds = (c: Ceiling): Id[] => [
  ...new Set([c.typeId, ...(c.levels ?? []).flatMap((l) => l.typeId ?? [])]),
];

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

/** Viditelné dělení plochy: kazety v rastru, lamely s mezerou, nebo děrovaná deska (průměr a rozteč děr, mm). */
export type CeilingPanel =
  | { readonly kind: 'tile'; readonly width: number; readonly length: number }
  | { readonly kind: 'slat'; readonly width: number; readonly gap: number }
  | { readonly kind: 'perforated'; readonly hole: number; readonly pitch: number };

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
