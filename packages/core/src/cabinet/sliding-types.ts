// Posuvné dveře skříně jako data (types.ts, základ 33); výpočet křídel je v sliding.ts.
/** Montáž posuvných dveří: mezi boky (kolejnice pod stropem a na dně) / před korpusem (přes boky). */
export type SlidingMount = 'inset' | 'front';
export const SLIDING_MOUNTS: readonly SlidingMount[] = ['inset', 'front'];
/** Výplň křídla: deska (dekor čel) / zrcadlo nebo sklo v hliníkovém rámu. */
export type SlidingFill = 'board' | 'mirror' | 'glass';
export const SLIDING_FILLS: readonly SlidingFill[] = ['board', 'mirror', 'glass'];
/** Nosná kolejnice: spodní (křídlo jede po vozících dole, nahoře vodítka) / horní (křídlo visí). */
export type SlidingCarrier = 'bottom' | 'top';
export const SLIDING_CARRIERS: readonly SlidingCarrier[] = ['bottom', 'top'];

/** Posuvné dveře skříně (Rozhodl Code STAV-nabytek-atyp, posuvné dveře). */
export interface SlidingDoors {
  /** Počet křídel (2–6). */
  readonly leaves: number;
  /** Počet kolejí (2 nebo 3); křídlo i jede na koleji i % tracks (0 = zadní). */
  readonly tracks: number;
  /** Překryv sousedních křídel (mm). */
  readonly overlap: number;
  readonly mount: SlidingMount;
  readonly fill: SlidingFill;
  readonly carrier: SlidingCarrier;
}
