// Venkovní stínění okna (docs/navrh-venkovni-zaluzie.md, schváleno 31. 12. 2026): vlastnost typu okna, u kusu jde
// přepsat. Ukládá se jen to, co se nastavuje; výšku svazku, kastlík, výřez a šířku žaluzie dopočítá box.ts.
import type { Id } from '../../ids/index.ts';

/** Druh a lamela: žaluzie Z-90, C-80, Z-70, předokenní roleta, screen (látková roleta). */
export const SHADING_KINDS = ['Z-90', 'C-80', 'Z-70', 'roller', 'screen'] as const;
export type ShadingKind = (typeof SHADING_KINDS)[number];

/** Provedení kastlíku: za obkladem, pod omítkou, přiznaný v ostění. */
export const SHADING_MOUNTS = ['cladding', 'plaster', 'exposed'] as const;
export type ShadingMount = (typeof SHADING_MOUNTS)[number];

/** Vodicí lišty: přiznané na ostění, zapuštěné do ostění, lanko. */
export const SHADING_RAILS = ['surface', 'recessed', 'cable'] as const;
export type ShadingRails = (typeof SHADING_RAILS)[number];

export const SHADING_CONTROLS = ['motor', 'crank'] as const;
export type ShadingControl = (typeof SHADING_CONTROLS)[number];

/** Co uživatel nastavil; co chybí, platí výchozí nebo spočítané (`SHADING_DEFAULTS`). */
export interface ShadingOptions {
  readonly kind?: ShadingKind;
  /** Chybí = podle skladby stěny. */
  readonly mount?: ShadingMount;
  /** Výška kastlíku (mm); chybí = svazek + rezerva + deska. */
  readonly boxHeight?: number;
  /** Vnitřní hloubka kastlíku (mm); chybí = podle druhu. */
  readonly boxDepth?: number;
  /** Odsazení kastlíku od obkladu nebo omítky (mm). */
  readonly offset?: number;
  /** Čelní deska kastlíku (mm); chybí = jen pod omítkou. */
  readonly frontBoard?: number;
  /** Horní a boční deska kastlíku (mm). */
  readonly board?: number;
  /** Materiál izolace za kastlíkem; chybí = materiál stěny. */
  readonly materialId?: Id;
  /** O kolik sahá obklad nebo omítka níž než kastlík (mm). */
  readonly coverDrop?: number;
  readonly rails?: ShadingRails;
  /** Stažení v kresbě a ve 3D (%), 0 = vytažená. */
  readonly drawn?: number;
  /** Naklopení lamel (°), 0 = vodorovně. */
  readonly tilt?: number;
  /** Barva lamel, lišt a krycího plechu (#rrggbb) a její kód (RAL 9006). */
  readonly color?: string;
  readonly colorRef?: string;
  readonly control?: ShadingControl;
}

/** Stínění typu okna. */
export interface WindowShading extends ShadingOptions {
  readonly kind: ShadingKind;
}

/** Hodnoty, které platí, dokud je uživatel nezmění (tabulka v návrhu). */
export const SHADING_DEFAULTS = {
  offset: 0,
  board: 15,
  coverDrop: 0,
  rails: 'surface',
  drawn: 0,
  tilt: 45,
  color: '#a5a8a6',
  colorRef: 'RAL 9006',
  control: 'motor',
} as const satisfies ShadingOptions;
