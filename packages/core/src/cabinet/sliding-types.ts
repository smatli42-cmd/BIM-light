// Posuvné dveře skříně jako data (types.ts, základ 33); kování je v sliding-systems.ts, míry v sliding-measures.ts.
/** Montáž posuvných dveří: mezi boky / před korpusem (přes boky); plyne z kování. */
export type SlidingMount = 'inset' | 'front';
/**
 * Kování (docs/navrh-posuvne-dvere.md): `board` mezi boky pro desku, `frame` mezi boky pro hliníkový rám,
 * `front` před korpusem, `small` malá skříňka mezi boky, `smallFront` malá skříňka před korpusem.
 */
export type SlidingSystem = 'board' | 'frame' | 'front' | 'small' | 'smallFront';
export const SLIDING_SYSTEM_KEYS: readonly SlidingSystem[] = [
  'board',
  'frame',
  'front',
  'small',
  'smallFront',
];
/** Výplň křídla: deska (dekor čel) / zrcadlo nebo sklo v hliníkovém rámu. */
export type SlidingFill = 'board' | 'mirror' | 'glass';
export const SLIDING_FILLS: readonly SlidingFill[] = ['board', 'mirror', 'glass'];
/** Nosná kolejnice: spodní (křídlo jede po vozících dole, nahoře vodítka) / horní (křídlo visí). */
export type SlidingCarrier = 'bottom' | 'top';
export const SLIDING_CARRIERS: readonly SlidingCarrier[] = ['bottom', 'top'];

/** Míry zadané ručně (mm); chybí = podle kování, tloušťky křídla a ostatních měr. */
export interface SlidingManual {
  /** Mezera mezi křídly v hloubce: od zadní plochy předního křídla k přední ploše zadního. */
  readonly gap?: number;
  /** Odsazení: mezi boky od přední hrany boku dovnitř k přednímu křídlu; před korpusem od korpusu k zadnímu křídlu. */
  readonly setback?: number;
  /** Šířka (zepředu dozadu) a výška jednoho profilu horní a dolní kolejnice; u zapuštěné výška = hloubka drážky. */
  readonly topRailWidth?: number;
  readonly topRailHeight?: number;
  readonly bottomRailWidth?: number;
  readonly bottomRailHeight?: number;
}
export const SLIDING_MEASURE_KEYS = [
  'gap',
  'setback',
  'topRailWidth',
  'topRailHeight',
  'bottomRailWidth',
  'bottomRailHeight',
] as const satisfies readonly (keyof SlidingManual)[];

/** Posuvné dveře skříně (Rozhodl Code STAV-nabytek-atyp, posuvné dveře). */
export interface SlidingDoors extends SlidingManual {
  /** Počet křídel (2–6). */
  readonly leaves: number;
  /** Počet kolejí (2 nebo 3); křídlo i jede na koleji i % tracks (0 = zadní). */
  readonly tracks: number;
  /** Překrytí sousedních křídel na šířku (mm). */
  readonly overlap: number;
  readonly system: SlidingSystem;
  readonly fill: SlidingFill;
  /** Jiná nosná kolejnice, než má kování; chybí = podle kování. */
  readonly carrier?: SlidingCarrier;
}
