// Pohled Situace (navrh-situace kap. 6 a 7): které podklady pohled ukazuje, v jakém pořadí a jak silně, a kam jsou v něm
// posunutá čísla parcel. Data podkladů patří projektu (`Model.site`), tady je jen to, co patří pohledu.
import type { Id } from '../ids/index.ts';
import type { JtskPoint } from '../terrain/types.ts';

/** Podklady, které nejsou obrázek; obrázek má v seznamu své id. */
export const NUMBERS = 'numbers';
export const BOUNDARIES = 'boundaries';
/** Kresba katastrální mapy: budovy, vnitřní kresba a značky. */
export const CADASTRE = 'cadastre';
/** Barevné plochy řešeného, dotčených a sousedních pozemků. */
export const PLOTS = 'plots';
export const CONTOURS = 'contours';
export const STREETS = 'streets';
export const ADDRESSES = 'addresses';

/** Přípojky nakreslené v programu a jejich ochranná pásma. */
export const UTILITIES = 'utilities';
export const ZONES = 'zones';

/** Kreslené podklady ve výchozím pořadí shora. */
export const DRAWN_BACKDROPS = [
  NUMBERS, UTILITIES, BOUNDARIES, STREETS, ADDRESSES, CONTOURS, CADASTRE, ZONES, PLOTS,
] as const; // prettier-ignore
export type DrawnBackdrop = (typeof DRAWN_BACKDROPS)[number];
export const isDrawn = (id: string): id is DrawnBackdrop =>
  (DRAWN_BACKDROPS as readonly string[]).includes(id);

export interface Backdrop {
  /** Kreslený podklad (`DRAWN_BACKDROPS`), nebo id obrázku. */
  readonly id: string;
  readonly visible: boolean;
  /** Síla 10–100 %. */
  readonly strength: number;
}

/** Předvolba výkresu, podle které je pohled nastavený (presets.ts). */
export type SitePresetKey = 'c1' | 'c2' | 'c3';

export interface SitePlan {
  /** Shora dolů: první v seznamu je nahoře. */
  readonly backdrops: readonly Backdrop[];
  /** Posunutá čísla: id parcely → místo v S-JTSK. */
  readonly numbers: Readonly<Record<Id, JtskPoint>>;
  readonly preset?: SitePresetKey;
  /** `house` = pohled otočený podle domu; chybí = sever nahoře. */
  readonly up?: 'house';
}

export const EMPTY_PLAN: SitePlan = { backdrops: [], numbers: {} };
export const MIN_STRENGTH = 10;
