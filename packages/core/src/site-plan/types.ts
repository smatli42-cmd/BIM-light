// Pohled Situace (navrh-situace kap. 6 a 7, etapa S1): které podklady pohled ukazuje, v jakém pořadí a jak silně, a kam
// jsou v něm posunutá čísla parcel. Data podkladů patří projektu (`Model.site`), tady je jen to, co patří pohledu.
import type { Id } from '../ids/index.ts';
import type { JtskPoint } from '../terrain/types.ts';

/** Podklady, které nejsou obrázek; obrázek má v seznamu své id. */
export const NUMBERS = 'numbers';
export const BOUNDARIES = 'boundaries';

export interface Backdrop {
  /** `numbers`, `boundaries`, nebo id obrázku. */
  readonly id: string;
  readonly visible: boolean;
  /** Síla 10–100 %. */
  readonly strength: number;
}

export interface SitePlan {
  /** Shora dolů: první v seznamu je nahoře. */
  readonly backdrops: readonly Backdrop[];
  /** Posunutá čísla: id parcely → místo v S-JTSK. */
  readonly numbers: Readonly<Record<Id, JtskPoint>>;
}

export const EMPTY_PLAN: SitePlan = { backdrops: [], numbers: {} };
export const MIN_STRENGTH = 10;
