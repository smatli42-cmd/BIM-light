// Otvor v hostiteli (základ 19, plán stěn Z4): samostatný prvek, který hostitele vyřízne.
// IFC: IfcOpeningElement + IfcRelVoidsElement (vztah = uložený odkaz `hostId`, ne shoda souřadnic).
// Okna a dveře (etapa 4) jsou výplní otvoru (`fill`, katalog okna-dveře).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { GraphicEffect } from '../style/types.ts';
import type { GeneratorLink, Status, VariantRef } from '../model/types.ts';
import type { OpeningFill } from '../window/types.ts';

/** Průchozí otvor, nebo nika (neprůchozí výklenek z jedné strany). */
export type OpeningKind = 'through' | 'niche';

/** Strana stěny, ze které je nika: referenční líc, nebo protilehlý. */
export type OpeningSide = 'ref' | 'opp';

/**
 * Obrys otvoru v pohledu na stěnu: body {x po stěně od počátku otvoru, z nad parapetem} (mm).
 * Zatím jen obdélník šířka × výška; obecný mnohoúhelník je připravený v datech.
 */
export type OpeningProfile =
  { readonly kind: 'rect' } | { readonly kind: 'polygon'; readonly points: readonly Vec2[] };

/**
 * Podlaha v otvoru až k podlaze (základ 14, ukládá se logicky): split = každá místnost dotáhne podlahu
 * do dělicí linie (dnes osa stěny, s dveřmi linie křídla / zárubně), ref = celá z místnosti u
 * referenčního líce (A), opp = celá z místnosti u protilehlého líce (B), none = žádná.
 */
export type FloorSplit = 'split' | 'ref' | 'opp' | 'none';
export const FLOOR_SPLITS: readonly FloorSplit[] = ['split', 'ref', 'opp', 'none'];

/**
 * Zobrazení otvoru v půdorysu (Archicad „Zobrazení v půdorysu“, STAV-rovina-rezu): auto = pravidlo
 * (opening/plan-cut.ts), cut = vždy řezem (rovina se zvedne do středu otvoru), overhead = vždy čárkovaně.
 */
export type PlanDisplay = 'auto' | 'cut' | 'overhead';
export const PLAN_DISPLAYS: readonly PlanDisplay[] = ['auto', 'cut', 'overhead'];

export interface Opening {
  readonly id: Id;
  readonly ifcClass: 'IfcOpeningElement';
  readonly category: 'opening';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  /** Podlaží = podlaží hostitele. */
  readonly storeyId: Id;
  /** Hostitelská stěna. */
  readonly hostId: Id;
  /** Vzdálenost od začátku referenční čáry k počátku otvoru, měřeno po referenční čáře (mm). */
  readonly offset: number;
  readonly width: number;
  readonly height: number;
  /** Parapet: spodní hrana nad spodkem stěny (mm). */
  readonly sill: number;
  readonly kind: OpeningKind;
  /** Nika: hloubka od líce (mm) a strana. U průchozího otvoru se nepoužívá. */
  readonly depth: number;
  readonly side: OpeningSide;
  readonly profile: OpeningProfile;
  /** Podlaha v otvoru (jen průchozí otvor k podlaze); bez hodnoty = split. */
  readonly floorSplit?: FloorSplit;
  /** Ostění v obloukové stěně: radiálně (výchozí, bez hodnoty), nebo rovnoběžně s osou otvoru. */
  readonly jambs?: 'radial' | 'parallel';
  /** Zobrazení v půdorysu; bez hodnoty = auto. */
  readonly planDisplay?: PlanDisplay;
  /** Přepis grafiky „ve všech pohledech“ (patro 5). */
  readonly graphicOverride?: GraphicEffect;
  /** Výplň otvoru: okno / dveře (etapa 4, IfcRelFillsElement); chybí = prázdný otvor. */
  readonly fill?: OpeningFill;
  /** Otvor vytvořený generátorem (přerušení nadezdívky pod čelem vikýře, základ 16). */
  readonly generator?: GeneratorLink;
  /** Výplň chrlič – pojistný přepad ploché střechy v atice (STAV-plocha-strecha P3, Rozhodl Code 2). */
  readonly scupper?: Scupper;
}

/** Chrlič (pojistný přepad) v otvoru atiky: vyložení před vnější líc (mm). */
export interface Scupper {
  readonly projection: number;
}

/** Výchozí rozměry nového otvoru (okno 1200 × 1500, parapet 900). */
export const DEFAULT_OPENING = { width: 1200, height: 1500, sill: 900, depth: 150 } as const;

/** Pilířek kratší než tato mez u napojeného konce = upozornění „těsně u rohu“ (mm). */
export const NEAR_CORNER = 100;
