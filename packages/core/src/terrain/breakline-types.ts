// Terénní hrana, zídka a obrubník (navrh-teren kap. 4 a 3.4, etapa T2): čára v m S-JTSK. Ukládá se jen to, co je ve
// výkresu, a rozhodnutí uživatele; výšky podle bodů na čáře se dopočítají (survey/edges.ts), takže oprava bodu opraví
// i hranu.
import type { Id } from '../ids/index.ts';

/** Hrana svahu, zídka, obrubník; `none` = jen podklad, do terénu nejde. */
export type BreaklineKind = 'slope' | 'wall' | 'kerb' | 'none';
export const BREAKLINE_KINDS: readonly BreaklineKind[] = ['slope', 'wall', 'kerb', 'none'];

/**
 * Odkud výška hrany je: bod geodeta, skutečné Z ve výkresu, zapsaná, dopočtená mezi dvěma známými, odhad z okolních
 * bodů. Uložené jsou jen `z` a `manual`, ostatní se počítají.
 */
export type EdgeHeightFrom = 'point' | 'z' | 'manual' | 'between' | 'around';

/** Vrchol čáry; výška (m Bpv bez posunu celého souboru) jen skutečná z výkresu nebo zapsaná. */
export interface BreakVertex {
  readonly e: number;
  readonly n: number;
  readonly z?: number;
  /** Dolní výška zídky nebo obrubníku. */
  readonly low?: number;
  /** Chybí u vrcholu bez výšky. */
  readonly from?: 'z' | 'manual';
}

/** Co s koncem za posledním známým bodem: uříznout, nebo vzít výšku z okolí (odhad). Chybí = čeká na rozhodnutí. */
export type EndRule = 'cut' | 'around';
export const END_RULES: readonly EndRule[] = ['cut', 'around'];

export interface Breakline {
  readonly id: Id;
  readonly kind: BreaklineKind;
  /** Jméno do seznamu (podle hladiny výkresu). */
  readonly name: string;
  /** Zaměření, ze kterého hrana je; s ním se vymění i odebere. Chybí = zadaná samostatně. */
  readonly sourceId?: Id;
  readonly vertices: readonly BreakVertex[];
  /** Druhá, dolní čára zídky nebo obrubníku nakresleného dvěma čarami. */
  readonly foot?: readonly BreakVertex[];
  /** Jak daleko smí bod od čáry ležet, aby k ní patřil (m); chybí = 0,05. */
  readonly tolerance?: number;
  readonly start?: EndRule;
  readonly end?: EndRule;
  /** Výška zídky nebo obrubníku (m): dolní výška = horní − tohle. */
  readonly height?: number;
  /** Na které straně čáry (ve směru kreslení) je níž; chybí = podle okolních bodů. */
  readonly lowSide?: 'left' | 'right';
}
