// Úprava povrchu (prvky stavby 9, základ 14; IFC IfcCovering): typ úpravy (malba, omítka, stěrka, obklad,
// dlažba, podlahovina, podhled, sokl) s materiálem projektu a u obkladu, dlažby, soklu a kazetového podhledu
// s formátem, spárou, zarovnáním, vazbou a natočením.
// Přiřazení je logické: místnost + stěna + strana + výšková zóna, nebo místnost + podlaha / strop.
// Plochy se nikdy neukládají, vždy se počítají z modelu (`surfaces.ts`, základ 4).
import type { Id } from '../ids/index.ts';
import type { LibraryRef } from '../model/types.ts';

export const COVERING_KINDS = [
  'paint',
  'plaster',
  'skim',
  'tiling',
  'floor-tiles',
  'flooring',
  'ceiling',
  'skirting',
] as const;
export type CoveringKind = (typeof COVERING_KINDS)[number];

export const COVERING_KIND_LABELS: Readonly<Record<CoveringKind, string>> = {
  paint: 'malba',
  plaster: 'štuková / dekorativní omítka',
  skim: 'stěrka',
  tiling: 'obklad',
  'floor-tiles': 'dlažba',
  flooring: 'podlahovina',
  ceiling: 'podhled',
  skirting: 'sokl',
};

/** IfcCoveringTypeEnum podle druhu (export IFC později). */
export const COVERING_IFC_TYPE: Readonly<Record<CoveringKind, string>> = {
  paint: 'CLADDING',
  plaster: 'CLADDING',
  skim: 'CLADDING',
  tiling: 'CLADDING',
  'floor-tiles': 'FLOORING',
  flooring: 'FLOORING',
  ceiling: 'CEILING',
  skirting: 'SKIRTINGBOARD',
};

/** Místa, kam druh úpravy patří (výběr v info boxu, kontrola náhrady při smazání typu). */
export type CoveringPlace = 'wall' | 'floor' | 'ceiling';
export const COVERING_KIND_PLACES: Readonly<Record<CoveringKind, readonly CoveringPlace[]>> = {
  paint: ['wall', 'ceiling'],
  plaster: ['wall', 'ceiling'],
  skim: ['wall', 'floor', 'ceiling'],
  tiling: ['wall'],
  'floor-tiles': ['floor'],
  flooring: ['floor'],
  ceiling: ['ceiling'],
  skirting: ['wall'],
};

/** Druhy úprav vhodné pro místo (v pořadí COVERING_KINDS). */
export const kindsFor = (place: CoveringPlace): CoveringKind[] =>
  COVERING_KINDS.filter((k) => COVERING_KIND_PLACES[k].includes(place));

/** Druhy, které můžou mít formát dlaždic (spárořez); podhled jen volitelně (kazetový podhled). */
export const TILED_KINDS: readonly CoveringKind[] = ['tiling', 'floor-tiles', 'skirting', 'ceiling'];

/** Druhy, které formát mít musí (obklad, dlažba, sokl); u podhledu je volitelný. */
export const TILE_REQUIRED_KINDS: readonly CoveringKind[] = ['tiling', 'floor-tiles', 'skirting'];

/**
 * Vazba (posun řad): stack = na střih (spáry průběžné), half = na půl (cihlová), third = na třetinu.
 * Řada se posouvá ve směru šířky dlaždice (u), po natočení ve směru natočené šířky.
 */
export const TILE_BONDS = ['stack', 'half', 'third'] as const;
export type TileBond = (typeof TILE_BONDS)[number];

export const TILE_BOND_LABELS: Readonly<Record<TileBond, string>> = {
  stack: 'na střih',
  half: 'na půl',
  third: 'na třetinu',
};

/** Posun řady (podíl šířky dlaždice + spáry) podle vazby. */
export const TILE_BOND_SHIFT: Readonly<Record<TileBond, number>> = { stack: 0, half: 1 / 2, third: 1 / 3 };

/** Zarovnání spárořezu: od rohu, na střed plochy, na osu spáry ve středu. */
export const TILE_ALIGNS = ['corner', 'center', 'axis'] as const;
export type TileAlign = (typeof TILE_ALIGNS)[number];

export const TILE_ALIGN_LABELS: Readonly<Record<TileAlign, string>> = {
  corner: 'od rohu',
  center: 'na střed',
  axis: 'na osu spáry',
};

/**
 * Formát obkladu / dlažby; spárořez se z něj počítá (`tiling.ts`). U kazetového podhledu je šířka a výška
 * rastr os profilů (modul 600 × 600) a spára šířka profilu – kazeta je o profil menší (`tiles.ts`).
 */
export interface TileFormat {
  /** Šířka a výška dlaždice (mm). */
  readonly width: number;
  readonly height: number;
  /** Šířka spáry (mm). */
  readonly joint: number;
  readonly jointColor: string;
  readonly align: TileAlign;
  /** Vazba řad (výchozí na střih). */
  readonly bond?: TileBond;
  /** Natočení mřížky kolem počátku (°, proti směru hodin v rovině plochy; výchozí 0). */
  readonly rotation?: number;
}

export interface CoveringType {
  readonly id: Id;
  readonly name: string;
  readonly kind: CoveringKind;
  /** Materiál projektu (barva ve 3D); null = bez materiálu. */
  readonly materialId: Id | null;
  readonly tile?: TileFormat;
  /**
   * Kód odstínu NCS nebo RAL (např. „NCS S 0502-Y“, „RAL 9010“), výrobce a výrobek – jen informace pro výpis
   * povrchových úprav a nápovědu; barvu dál dává materiál (rozhodnutí uživatele 2026-12-08). Chybí = neurčeno.
   */
  readonly shade?: string;
  readonly manufacturer?: string;
  readonly product?: string;
  readonly source?: LibraryRef;
}

/** Informační pole typu úpravy (odstín, výrobce, výrobek). */
export const COVERING_INFO_KEYS = ['shade', 'manufacturer', 'product'] as const;
export type CoveringInfoKey = (typeof COVERING_INFO_KEYS)[number];

/** Kód odstínu: prázdný, nebo začíná NCS / RAL (velikost písmen se srovná). null = neplatný. */
export function normalizeShade(v: string): string | null {
  const t = v.trim().replace(/\s+/g, ' ');
  if (!t) return '';
  const m = /^(ncs|ral)(?![a-z])\s*(.*)$/i.exec(t);
  return m ? `${(m[1] as string).toUpperCase()} ${m[2] ?? ''}`.trim() : null;
}

/** Výšková zóna na stěně: typ úpravy od horní hrany předchozí zóny do `top` nad čistou podlahou. */
export interface CoveringZone {
  /** Typ úpravy; null = bez úpravy (holá konstrukce). */
  readonly typeId: Id | null;
  /** Horní hrana zóny nad čistou podlahou (mm); null = až ke stropu (poslední zóna). */
  readonly top: number | null;
}

/**
 * Svislá hrana plochy na líci: vzdálenost od začátku, nebo od konce líce (mm). Plocha v koutě u konce
 * stěny tak zůstane v koutě i po prodloužení stěny (navázání na hranu líce, základ 14).
 */
export interface RegionEdge {
  readonly from: 'start' | 'end';
  readonly d: number;
}

/**
 * Plocha na líci stěny (Revit Split Face + Paint): obdélník s vlastním typem úpravy a vlastním počátkem
 * spárořezu, leží přes výškové zóny líce (např. kout sprchy do stropu, čtverec uprostřed stěny). Pozdější
 * plocha v seznamu leží nad dřívější.
 */
export interface CoveringRegion {
  /** Id plochy v rámci líce (`p1`, `p2`…). */
  readonly id: string;
  readonly typeId: Id | null;
  /** Úsek líce, ke kterému plocha patří (líc přerušený jinou stěnou má víc úseků); výchozí 0. */
  readonly run?: number;
  readonly u0: RegionEdge;
  readonly u1: RegionEdge;
  /** Spodní a horní hrana nad čistou podlahou (mm); v1 null = ke stropu. */
  readonly v0: number;
  readonly v1: number | null;
}

/** Strana stěny, na kterou se v místnosti díváme: líc (ref / opp), nebo čelo volného konce. */
export const FACE_SIDES = ['ref', 'opp', 'start', 'end'] as const;
export type FaceSide = (typeof FACE_SIDES)[number];

/** Přiřazení úprav povrchů místnosti (uloženo v místnosti, odkazy jsou logické – základ 14). */
export interface RoomCoverings {
  /** Zóny stěn pro celou místnost (odspodu nahoru). */
  readonly wallZones?: readonly CoveringZone[];
  /** Přepis pro jednu stěnu a stranu; klíč `wallId:strana`. */
  readonly wallOverrides?: Readonly<Record<string, readonly CoveringZone[]>>;
  /** Plochy na líci stěny přes zóny (svislé dělení, obdélník); klíč `wallId:strana`. */
  readonly wallRegions?: Readonly<Record<string, readonly CoveringRegion[]>>;
  readonly floor?: Id | null;
  readonly ceiling?: Id | null;
  /**
   * Posun počátku spárořezu vůči bodu zarovnání (mm v rovině plochy u, v); klíč `floor`, `ceiling`,
   * `wallId:strana`, nebo `wallId:strana#idPlochy` (základ 14 – logicky, ne souřadnicí).
   */
  readonly tileOrigins?: Readonly<Record<string, { readonly x: number; readonly y: number }>>;
  /**
   * Spárořez stěn navázaný přes roh (rozvinutý pás od nejdelší stěny); jinak má každá stěna vlastní
   * zarovnání. Ostění navazuje na stěnu vždy.
   */
  readonly tileWrap?: boolean;
}

export const faceKey = (wallId: Id, side: FaceSide): string => `${wallId}:${side}`;

/** Celá stěna jednou úpravou (bez zón). */
export const NO_ZONES: readonly CoveringZone[] = [{ typeId: null, top: null }];
