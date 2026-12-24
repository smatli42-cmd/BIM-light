// Tvar dílu „přechod po dráze“ (STAV-tvary-3d P): obrysy rozmístěné po křivce nebo lomené dráze. Obrys leží kolmo na
// dráhu; při pohledu po jejím směru míří u doprava a v nahoru.
import type { ContourSrc, EdgeMark, Formula, PathPoint } from './custom-types.ts';

/** Směr, který drží osu v obrysu všude nahoře. */
export const UP_DIRECTIONS = ['x', '-x', 'y', '-y', 'z', '-z'] as const;
export type UpDirection = (typeof UP_DIRECTIONS)[number];

export interface SweepSection {
  /** Místo na dráze: pořadí bodu od nuly, i mezi body (1,5). Jediný obrys ho nepotřebuje. */
  readonly at?: Formula;
  readonly contour: ContourSrc;
  /** Posun obrysu od dráhy [u, v]. */
  readonly shift?: readonly [Formula, Formula];
  /** Natočení obrysu kolem dráhy (° proti směru hodin při pohledu po dráze). */
  readonly turn?: Formula;
  readonly edge?: EdgeMark;
}

export interface SweepShape {
  readonly kind: 'sweep';
  readonly path: readonly PathPoint[];
  /** Plynulá křivka body dráhy; jinak lomená s ohyby `bend`, bez nich na pokos. */
  readonly curve?: boolean;
  /** Poloměr ohybů lomené dráhy. */
  readonly bend?: Formula;
  /** Obrysy; před prvním a za posledním se obrys nemění. */
  readonly sections: readonly SweepSection[];
  /** Osa v míří všude tímto směrem; chybí = obrys se po dráze jen naklání a nekroutí. */
  readonly up?: UpDirection;
  /** Plynulý průběh mezi obrysy; jinak rovný. */
  readonly smooth?: boolean;
  readonly startFillet?: Formula;
  readonly endFillet?: Formula;
  /** Bodů obrysu (výchozí 48, násobek čtyř). */
  readonly segments?: number;
}
