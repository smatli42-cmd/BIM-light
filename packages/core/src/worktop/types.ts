// Pracovní deska (navrh-editor-skrine 7.2 bod 4, rozhodnutí uživatele 2026-12-13 „Samostatný prvek“): jedna
// deska přes víc skříněk jako v Archicadu a Revitu. Obrys se nekreslí ani neukládá – počítá se ze skříněk pod
// deskou (základ 4: geometrie k hostiteli), uložené jsou jen skříňky, přesahy, spoje, tloušťka a materiál.
// IFC: IfcFurniture (kategorie Nábytek, vrstva Nábytek). Vše v mm, čistá JSON data.
import type { Cutout } from '../cutout/types.ts';
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';
import type { PlanOrder } from '../plan-cover/types.ts';
import type { GraphicEffect } from '../style/types.ts';

/** Přesah desky přes skříňky (mm): vpředu přes čela, vzadu, na volném levém / pravém konci řady. */
export interface WorktopOverhang {
  readonly front: number;
  readonly back: number;
  readonly left: number;
  readonly right: number;
}

export const DEFAULT_OVERHANG: WorktopOverhang = { front: 20, back: 0, left: 0, right: 0 };
/** Přesah vpředu nad kuchyňskými skříňkami hloubky 578 (korpus 560 + dvířka 18): deska má 600 jako u nové linky. */
export const KITCHEN_DEPTH = 578;
export const KITCHEN_OVERHANG = 22;
/** Výchozí tloušťka kuchyňské pracovní desky (DTD s laminátem 38 mm). */
export const DEFAULT_WORKTOP_THICKNESS = 38;
export const WORKTOP_THICKNESS_MIN = 10;
export const WORKTOP_THICKNESS_MAX = 100;
/** Největší přesah (mm) – víc už je barová deska na konzolích. */
export const OVERHANG_MAX = 400;

/**
 * Zaoblený roh obrysu (PM5-10): vrchol obrysu v soustavě první skříňky (x po čele, y dozadu, mm) a poloměr.
 * Roh jde se skříňkami; vrchol, který po změně skříněk v obrysu už není, se přeskočí.
 */
export interface WorktopCorner {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Největší poloměr rohu (mm). */
export const CORNER_RADIUS_MAX = 2000;

/**
 * Spoj desky v rohu nebo v T (E4f / 2, jako napojení stěn – základ 24): konec řady skříňky `cabinetId`
 * (start = levý konec při pohledu zepředu, end = pravý) se napojí na jinou řadu. miter = pokos (šikmý řez
 * od vnitřního k vnějšímu rohu, jen v rohu do L); butt = na tupo: tato řada končí na přední hraně druhé,
 * ta jde rohem celá. Bez spoje je roh jeden kus (dosavadní chování).
 */
export interface WorktopJunction {
  readonly cabinetId: Id;
  readonly end: 'start' | 'end';
  readonly kind: 'miter' | 'butt';
}

export interface Worktop {
  readonly id: Id;
  readonly ifcClass: 'IfcFurniture';
  readonly category: 'furniture';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Označení do výpisu (PD1). */
  readonly mark: string;
  readonly name: string;
  /** Skříňky pod deskou; obrys a výška se počítají z nich (pořadí: první určuje osu spojů). */
  readonly cabinetIds: readonly Id[];
  readonly thickness: number;
  readonly overhang: WorktopOverhang;
  /**
   * Spoje (spáry mezi kusy desky): vzdálenost od levého konce desky po ose první skříňky (mm). Deska se
   * v nich dělí na kusy – každý kus je řádek výpisu (přířez).
   */
  readonly joints: readonly number[];
  /** Materiál desky; null = bez materiálu (šedá). */
  readonly materialId: Id | null;
  /** Výřezy (souřadnice půdorysu): ruční a od předmětů (dřez, varná deska); chybí = žádné. */
  readonly cutouts?: readonly Cutout[];
  /** Zaoblené rohy obrysu; chybí = ostré rohy. */
  readonly corners?: readonly WorktopCorner[];
  /** Spoje v rozích a v T (E4f / 2); chybí = rohy bez spáry. */
  readonly junctions?: readonly WorktopJunction[];
  readonly graphicOverride?: GraphicEffect;
  /** Pořadí v půdorysu proti ostatnímu nábytku: vždy navrchu / vespod; chybí = podle výšky (plan-cover). */
  readonly planOrder?: PlanOrder;
}
