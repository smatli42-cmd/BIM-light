// Sestava nábytku (A5, navrh-atyp-nabytek-2 3.11, Rozhodl Code 11–12): kuchyňská linka nebo pracovní místo
// (stůl + kontejner + paravan) z atypů. IFC IfcElementAssembly. Sestava nemá vlastní polohu – posun a otočení
// jsou posun a otočení členů (Rozhodl Code A5-1, základ 4). Společné díly (krycí deska, sokl, sedák…) jsou
// atypy s vazbou `Cabinet.shared` (A5c) – poloha a délka se počítají z členů. Vše v mm, čistá JSON data.
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';
import type { AtypLibraryLink } from '../furniture/library-link.ts';

export interface FurnitureAssembly {
  readonly id: Id;
  readonly ifcClass: 'IfcElementAssembly';
  readonly category: 'furniture';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Označení z řady atypů (A10); členové dostanou podřízené A10.1, A10.2… */
  readonly mark: string;
  readonly name: string;
  /** Členové – atypy (skříně, stoly, paravany); pořadí označení se počítá z polohy. */
  readonly memberIds: readonly Id[];
  /** Pohledy výkresu atypu sestavy (příkaz assembly.createDrawingViews). */
  readonly drawing?: AssemblyDrawingRefs;
  /** Vlastní kóty editoru sestavy (připomínka k A5d 3, user-dims.ts); volitelné, bez SCHEMA_VERSION. */
  readonly dims?: readonly AssemblyDim[];
  /** Odkaz na položku knihovny Moje atypy (A5b); chybí = sestava vznikla v projektu. */
  readonly library?: AtypLibraryLink;
}

export const ASSEMBLY_DIM_VIEWS = ['plan', 'front'] as const;
export type AssemblyDimView = (typeof ASSEMBLY_DIM_VIEWS)[number];
export const ASSEMBLY_DIM_EDGES = ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'] as const;
export type AssemblyDimEdge = (typeof ASSEMBLY_DIM_EDGES)[number];

/** Odkaz bodu kóty na hranu obálky kusu / dílu v soustavě sestavy. */
export interface AssemblyDimRef {
  readonly piece: Id;
  readonly edge: AssemblyDimEdge;
}

/** Vlastní kóta sestavy: body v soustavě pohledu (plan x / y, front x / z), odsazení čáry od prvního bodu. */
export interface AssemblyDim {
  readonly id: string;
  readonly view: AssemblyDimView;
  readonly points: readonly { readonly x: number; readonly y: number }[];
  readonly offset: number;
  readonly refs?: readonly (AssemblyDimRef | null)[];
}

export interface AssemblyDrawingRefs {
  readonly planViewId?: Id;
  readonly frontId?: Id;
  /** Řez každým členem: id člena → id řezu. */
  readonly sectionIds?: Readonly<Record<Id, Id>>;
  readonly legendId?: Id;
}

/**
 * Druhy společných dílů (A5c, Rozhodl Code A5c-1, A5c-2): krycí deska, sokl, krycí bok, krycí záda, lišta,
 * čalouněný sedák a opěrák, vlastní dílec. Společný díl je atyp s dílci (`Cabinet.shared`), poloha a délka
 * se počítají z kusů sestavy (shared-geometry.ts).
 */
export const SHARED_PART_KINDS = [
  'topCover',
  'plinth',
  'sideCover',
  'backCover',
  'strip',
  'seat',
  'backrest',
  'custom',
] as const;
export type SharedPartKind = (typeof SHARED_PART_KINDS)[number];

export const SHARED_PART_NAMES: Readonly<Record<SharedPartKind, string>> = {
  topCover: 'Krycí deska',
  plinth: 'Sokl',
  sideCover: 'Krycí bok',
  backCover: 'Krycí záda',
  strip: 'Lišta',
  seat: 'Čalouněný sedák',
  backrest: 'Čalouněný opěrák',
  custom: 'Společný dílec',
};

/** Strana kusů, ke které díl přiléhá (při pohledu zepředu na čelo). */
export const SHARED_FACES = ['top', 'bottom', 'front', 'back', 'left', 'right'] as const;
export type SharedFace = (typeof SHARED_FACES)[number];

export const SHARED_ROWS = ['lower', 'upper', 'all'] as const;
export type SharedRow = (typeof SHARED_ROWS)[number];

/** Vratka soklu (boční sokl na konci řady): auto = podle druhu soklu na volném konci (navrh-nozky S8) a kolem
 *  ostrůvku (S12); around = kolem dokola všude, kde není stěna ani další kus. */
export const PLINTH_RETURNS = ['auto', 'none', 'left', 'right', 'both', 'around'] as const;
export type PlinthReturns = (typeof PLINTH_RETURNS)[number];

/** Společný sokl a krajní boky na podlaze (navrh-nozky 6.1): full = lišta přes celou délku, boky mají výřez;
 *  between = krajní boky jdou k podlaze a lišta je mezi nimi. */
export const PLINTH_ENDS = ['full', 'between'] as const;
export type PlinthEnds = (typeof PLINTH_ENDS)[number];

/** Rozměry dílu; chybí = výchozí podle druhu (SHARED_DEFAULTS). */
export interface SharedParams {
  /** Tloušťka desky (podkladu čalounění). */
  readonly thickness?: number;
  /** Přesah vpředu (krycí deska, sedák) nebo zapuštění soklu za čelo korpusu (mm). */
  readonly overhang?: number;
  /** Výška soklu, lišty, opěráku; 0 / chybí u soklu = podle nožek / soklu kusů. */
  readonly height?: number;
  /** Pěna čalounění (sedák, opěrák). */
  readonly foam?: number;
  /** Zaoblení hran čalounění (R). */
  readonly radius?: number;
  /** Vratky soklu. */
  readonly returns?: PlinthReturns;
  /** Délka vratek soklu od čela dozadu (mm); 0 / chybí = až k zádům kusů. */
  readonly depth?: number;
  /** Krajní boky u soklu; chybí = full. */
  readonly ends?: PlinthEnds;
}

/**
 * Vazba společného dílu na sestavu: druh, strana kusů, rozsah od – do (chybí = od prvního / do posledního
 * kusu řady – díl se s přidaným kusem prodlouží) a odsazení začátku a konce (+ = delší). Řada: lower = kusy
 * na zemi (nejnižší pás výšky po 300 mm, members.ts), upper = nejvyšší pás, all = všechny kusy.
 */
export interface SharedBinding {
  readonly assemblyId: Id;
  readonly kind: SharedPartKind;
  readonly face: SharedFace;
  readonly row: SharedRow;
  readonly from?: Id;
  readonly to?: Id;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly params: SharedParams;
}

/** Výchozí strana a rozměry druhů (Rozhodl Code A5c-2). */
export const SHARED_DEFAULTS: Readonly<
  Record<
    SharedPartKind,
    { face: SharedFace; row: SharedRow } & Required<Omit<SharedParams, 'returns' | 'depth' | 'ends'>>
  >
> = {
  topCover: { row: 'upper', face: 'top', thickness: 18, overhang: 20, height: 0, foam: 0, radius: 0 },
  plinth: { row: 'lower', face: 'bottom', thickness: 16, overhang: 0, height: 0, foam: 0, radius: 0 },
  sideCover: { row: 'all', face: 'right', thickness: 18, overhang: 0, height: 0, foam: 0, radius: 0 },
  backCover: { row: 'all', face: 'back', thickness: 18, overhang: 0, height: 0, foam: 0, radius: 0 },
  strip: { row: 'upper', face: 'bottom', thickness: 18, overhang: 0, height: 40, foam: 0, radius: 0 },
  seat: { row: 'lower', face: 'top', thickness: 18, overhang: 0, height: 0, foam: 60, radius: 20 },
  backrest: { row: 'lower', face: 'back', thickness: 18, overhang: 0, height: 400, foam: 40, radius: 20 },
  custom: { row: 'all', face: 'top', thickness: 18, overhang: 0, height: 0, foam: 0, radius: 0 },
};

/** Výchozí výška soklu, když kusy nemají nožky ani vlastní sokl (mm). */
export const PLINTH_FALLBACK = 100;

/** Nejdelší deska bez spoje – delší díl výpis upozorní (Rozhodl Code A5c-5). */
export const MAX_BOARD_LENGTH = 2800;
