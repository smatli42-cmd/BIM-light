// Výřez v desce (navrh-editor-skrine 7.2 bod 4, základ 19 – jeden mechanismus otvoru v hostiteli): průchozí
// obdélník se zaoblenými rohy nebo kruh v rovině hostitele. Hostitel je pracovní deska (souřadnice půdorysu)
// nebo dílec skříně (souřadnice v rovině dílce: u po délce, v po šířce od rohu dílce). Výřez se `source`
// patří předmětu (dřez, umyvadlo, varná deska) – počítá ho follow z typu předmětu, ručně se nemění.
// Výřez libovolného tvaru (`polygon`) nese body vůči středu – převzatý z 2D kresby nebo zadaný body (AI).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

export type CutoutShape = 'rect' | 'circle';
export const CUTOUT_SHAPES: readonly CutoutShape[] = ['rect', 'circle'];
/** Tvar výřezu v hostiteli: obdélník, kruh, nebo libovolný mnohoúhelník (`points`). */
export type CutoutForm = CutoutShape | 'polygon';
export const CUTOUT_FORMS: readonly CutoutForm[] = [...CUTOUT_SHAPES, 'polygon'];

export interface Cutout {
  /** Id výřezu v rámci hostitele (v1, v2…). */
  readonly id: string;
  readonly shape: CutoutForm;
  /** Střed výřezu v rovině hostitele (mm). */
  readonly x: number;
  readonly y: number;
  /** Rozměr po ose výřezu (kruh: průměr; mnohoúhelník: obalový obdélník bodů). */
  readonly width: number;
  /** Rozměr napříč (kruh: nepoužije se). */
  readonly depth: number;
  /** Zaoblení rohů obdélníku (mm); půl kratší strany = ovál. */
  readonly radius: number;
  /** Natočení osy výřezu ve stupních proti směru hodin. */
  readonly angle: number;
  /** Mnohoúhelník: body proti směru hodin vůči středu (x, y), před natočením. */
  readonly points?: readonly Vec2[];
  /** Předmět, kterému výřez patří (počítá se z dílu výřez jeho modelu); chybí = ruční výřez. */
  readonly source?: Id;
  /** Výřez dopočtený ze spoje: `plinth` = místo pro společný sokl sestavy (cabinet/plinth-cut.ts). */
  readonly joint?: 'plinth';
}

/** Výřez, který počítá program (předmět nebo spoj) – ručně se nemění. */
export const isDerivedCutout = (c: Pick<Cutout, 'source' | 'joint'>): boolean => !!c.source || !!c.joint;

export const CUTOUT_MIN = 20;
export const CUTOUT_MAX = 3000;
