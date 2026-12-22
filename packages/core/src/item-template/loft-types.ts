// Tvar dílu „přechod mezi obrysy“ (navrh-3d-tvary T3, T4, fáze B): obrysy, prohlubeň od okraje a skořepina.
import type { ContourSrc, EdgeMark, Formula, PartAxis } from './custom-types.ts';

/** Sklon stěny od předchozího obrysu (° od roviny obrysu): jeden, nebo vlevo, vpravo, vzadu, vpředu. */
export type LoftSlope = Formula | readonly [Formula, Formula, Formula, Formula];

/** Obrys přechodu ve výšce `at` podél osy. */
export interface LoftSection {
  readonly at: Formula;
  /** Obrys; chybí jen u obrysu se `slope`. */
  readonly contour?: ContourSrc;
  /** Místo obrysu: předchozí obrys zmenšený tak, aby stěna měla tento sklon (90 = kolmá, víc = rozšiřuje se). */
  readonly slope?: LoftSlope;
  /** Posun obrysu kolmo k ose. */
  readonly shift?: readonly [Formula, Formula];
  /** Vyznačená hrana; true a "always" je u hladkého přechodu (`smooth`) zároveň zlom. */
  readonly edge?: EdgeMark;
  /** Zaoblení zlomu stěny u vnitřního obrysu (oblouk dna); krajní obrysy mají rimFillet, baseFillet, bottomFillet. */
  readonly fillet?: Formula;
}

/** Přechod mezi obrysy (Blend v Revitu, RULED / COONS v GDL). */
export interface LoftShape {
  readonly kind: 'loft';
  readonly axis: PartAxis;
  readonly sections: readonly LoftSection[];
  /** Hladký průběh mezi obrysy; jinak rovné stěny. */
  readonly smooth?: boolean;
  /** Zaoblení hrany u posledního (okraj) a u prvního obrysu (spodek). */
  readonly rimFillet?: Formula;
  readonly baseFillet?: Formula;
  /** Bodů obrysu (výchozí 64, násobek čtyř). */
  readonly segments?: number;
  readonly hollow?: LoftHollow;
  readonly shell?: LoftShell;
}

export interface LoftHollow {
  /** Vnitřní obrysy od okraje (první ve výšce posledního obrysu přechodu) ke dnu. */
  readonly sections: readonly LoftSection[];
  readonly smooth?: boolean;
  /** Zaoblení vnitřní hrany okraje (chybí = jako okraj přechodu) a dna. */
  readonly rimFillet?: Formula;
  readonly bottomFillet?: Formula;
  /** Nejmenší povolená tloušťka stěny a dna (výchozí 3 mm). */
  readonly wall?: Formula;
  /** Otvor skrz: poslední obrys leží ve výšce prvního obrysu přechodu a dno chybí. */
  readonly through?: boolean;
}

/** Otevřená strana skořepiny: rovina prvního obrysu, nebo záda (menší y; jen u osy z). */
export const SHELL_SIDES = ['base', 'back'] as const;

/** Skořepina: těleso je duté, stěna má všude tloušťku `wall` (i kolem prohlubně) a z jedné strany je otevřené. */
export interface LoftShell {
  readonly wall: Formula;
  readonly open: (typeof SHELL_SIDES)[number];
}
