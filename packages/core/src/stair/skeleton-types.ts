// Tvar kostry schodiště (navrh-schodiste-2 část 2.2): stupně, ramena a podesty spočítané ze stopy a pravidel
// dělení. Jen typy – výpočet je v skeleton.ts, hrany ramene v skeleton-flight.ts, podesty v skeleton-landing.ts.
import type { Vec2 } from '../geometry/index.ts';
import type { DivisionNote } from './division.ts';
import type { ArcInfo } from './skeleton-arc.ts';
import type { StairDivision, StairStepOverride, StairZone } from './footprint.ts';
import type { WinderMethod } from './winders.ts';

export interface SkeletonStep {
  /** Číslo výšky od nástupu (1…n). */
  readonly number: number;
  /** Rameno (index od 0) a zóna stopy. */
  readonly flight: number;
  readonly zone: number;
  /** Přední hrana – kde stojí podstupnice (levý a pravý bod). */
  readonly front: readonly [Vec2, Vec2];
  /** Obrys stupnice; null = nášlap je podesta nebo podlaha (poslední výška ramene, doplněk E9). */
  readonly outline: readonly Vec2[] | null;
  /** Výška stupně (mm) a úroveň nášlapu nad ±0. */
  readonly rise: number;
  readonly z: number;
  /** Šířka stupně b na výstupní čáře (mm); null bez stupnice. */
  readonly going: number | null;
  /** Obrys je vlastní (výjimka stupně, K3), ne spočítaný z kostry. */
  readonly custom?: boolean;
}

export interface SkeletonFlight {
  readonly index: number;
  readonly zone: number;
  readonly risers: number;
  readonly treads: number;
  /** Číslo první výšky ramene. */
  readonly firstStep: number;
  readonly zStart: number;
  readonly zEnd: number;
  /** Střed první hrany, směr výstupu, šířka mezi okraji. */
  readonly start: Vec2;
  readonly dir: Vec2;
  readonly width: number;
  /** Průměrná výška a šířka stupně; `uniform` = všechny stupně ramene stejné. */
  readonly rise: number;
  readonly going: number;
  readonly uniform: boolean;
  /** Délka výstupní čáry zóny a o kolik ji stupně přečnívají (pevné b). */
  readonly length: number;
  readonly over: number;
  readonly winders: boolean;
  readonly narrowest: number | null;
  readonly edges: readonly (readonly [Vec2, Vec2])[];
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  readonly walk: readonly Vec2[];
  readonly pinned: boolean;
  /** Rameno po oblouku (K4): střed, poloměry, úhel stupně. */
  readonly arc?: ArcInfo;
}

export interface SkeletonLanding {
  /** Zóna stopy; −1 = vodorovný zbytek zóny ramene pod ní (pevné b). */
  readonly zone: number;
  readonly outline: readonly Vec2[];
  readonly z: number;
  /** Výška nad nástupem (mm) a zda ji drží špendlík. */
  readonly level: number;
  readonly pinned: boolean;
}

export interface StairSkeleton {
  readonly height: number;
  readonly bottom: number;
  /** Počet výšek celkem (= součet ramen) a průměrná výška stupně H / n. */
  readonly risers: number;
  readonly rise: number;
  readonly flights: readonly SkeletonFlight[];
  readonly landings: readonly SkeletonLanding[];
  readonly steps: readonly SkeletonStep[];
  /** Špendlíky, které nešly dodržet. */
  readonly notes: readonly DivisionNote[];
}

export interface SkeletonInput {
  readonly zones: readonly StairZone[];
  readonly division: StairDivision;
  readonly steps: Readonly<Record<string, StairStepOverride>>;
  /** Nástup nad ±0 a konstrukční výška H (mm). */
  readonly bottom: number;
  readonly height: number;
  /** Mez výšky stupně pro počet výšek `auto` (typ schodiště). */
  readonly riserMax: number;
  readonly winderMethod: WinderMethod;
  readonly winderMin: number;
}
