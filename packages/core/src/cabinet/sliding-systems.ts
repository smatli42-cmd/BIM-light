// Kování posuvných dveří jako data: míry z listů výrobců (docs/navrh-posuvne-dvere.md – zdroj u každého čísla).
// Program kreslí zjednodušený průřez; konkrétní výrobek určí truhlář.
import type { CorpusParams, SlidingCarrier, SlidingFill, SlidingMount, SlidingSystem } from './types.ts';

export interface RailSpec {
  /** Šířka profilu; u společného profilu všech kolejí `extra` = přes rozteče kolejí. */
  readonly width?: number;
  readonly extra?: number;
  readonly height: number;
}

export interface SlidingSpec {
  readonly name: string;
  readonly mount: SlidingMount;
  readonly carrier: SlidingCarrier;
  /** Rozteč kolejí daná profilem; bez ní platí `gap` a rozteč = křídlo + mezera. */
  readonly pitch?: number;
  readonly gap?: number;
  readonly minGap: number;
  /** Odsazení; chybí = horní profil lícuje s přední hranou boku. */
  readonly setback?: number;
  readonly minSetback: number;
  readonly top: RailSpec;
  readonly bottom: RailSpec;
  /** Společný profil pro všechny koleje (jinak má každá kolej vlastní). */
  readonly joint: { readonly top: boolean; readonly bottom: boolean };
  /** Nejmenší volná výška pod dnem (sokl nebo zavěšení): vodítko a křídlo pod ním. */
  readonly under: number;
  /** Rozsah křídla podle výrobce (jen upozornění). */
  readonly wing: {
    readonly minWidth: number;
    readonly maxWidth: number;
    readonly maxHeight: number;
  };
}

export const SLIDING_SYSTEMS: Readonly<Record<SlidingSystem, SlidingSpec>> = {
  // Laguna (horní dvojitá 77,2, trojitá 115,2, rozteč 38, křídlo = světlá výška − 40), Sevroll (spodní 49 × 7,5).
  board: {
    ...{ name: 'Mezi boky – deska', mount: 'inset', carrier: 'bottom' },
    ...{ pitch: 38, minGap: 5, minSetback: 2, under: 0 },
    top: { extra: 1.2, height: 40 },
    bottom: { extra: 11.6, height: 7.5 },
    joint: { top: true, bottom: true },
    wing: { minWidth: 400, maxWidth: 1200, maxHeight: 2700 },
  },
  // Häfele Slido 45 pro výplň 10 mm (horní 76,5 × 35, spodní 44 × 9, rozteč 37,5, svislý profil rámu 32 hluboký).
  frame: {
    ...{ name: 'Mezi boky – rám', mount: 'inset', carrier: 'bottom' },
    ...{ pitch: 37.5, minGap: 4, minSetback: 2, under: 0 },
    top: { extra: 1.5, height: 35 },
    bottom: { extra: 6.5, height: 9 },
    joint: { top: true, bottom: true },
    wing: { minWidth: 400, maxWidth: 1000, maxHeight: 2500 },
  },
  // Hettich TopLine L (pojezd na přední hraně stropu, vodítko 46 × 30 pod dnem, 8 mm od korpusu, mezi křídly 12).
  front: {
    ...{ name: 'Před korpusem', mount: 'front', carrier: 'top' },
    ...{ gap: 12, minGap: 6, setback: 8, minSetback: 6, under: 60 },
    top: { width: 16.5, height: 59 },
    bottom: { width: 46, height: 30 },
    joint: { top: true, bottom: true },
    wing: { minWidth: 550, maxWidth: 1500, maxHeight: 2600 },
  },
  // Hettich SlideLine 55 (drážka 7,5 × 5,5 ve dně a stropu, mezi křídly aspoň 6, křídlo 4,5 nad dnem a pod stropem).
  small: {
    ...{ name: 'Malá skříňka mezi boky', mount: 'inset', carrier: 'bottom' },
    ...{ gap: 6, minGap: 6, setback: 5, minSetback: 0, under: 0 },
    top: { width: 7.5, height: 5.5 },
    bottom: { width: 7.5, height: 5.5 },
    joint: { top: false, bottom: false },
    wing: { minWidth: 400, maxWidth: 800, maxHeight: 1500 },
  },
  // Häfele Slido Classic 20 VF T (koleje 28 × 13 shora ve stropu, vodítka 14 × 12 zespodu ve dně, mezery 7).
  smallFront: {
    ...{ name: 'Malá skříňka, dveře vpředu', mount: 'front', carrier: 'top' },
    ...{ gap: 7, minGap: 5, setback: 7, minSetback: 5, under: 30 },
    top: { width: 28, height: 13 },
    bottom: { width: 14, height: 12 },
    joint: { top: false, bottom: false },
    wing: { minWidth: 350, maxWidth: 1000, maxHeight: 1800 },
  },
};

/** Kování dveří; neznámé (soubor z vývojové fáze) se čte jako deska mezi boky. */
export const slidingSpec = (sl: { readonly system: SlidingSystem }): SlidingSpec =>
  SLIDING_SYSTEMS[sl.system] ?? SLIDING_SYSTEMS.board;

/** Do této výšky skříně je výchozí malé kování (křídlo SlideLine 55 je nejvýš 1500 mm vysoké). */
export const SMALL_HEIGHT = 1500;

/** Kování, které skříň dostane sama: podle výšky a výplně. */
export const defaultSystem = (p: Pick<CorpusParams, 'height'>, fill: SlidingFill = 'board'): SlidingSystem =>
  p.height <= SMALL_HEIGHT ? 'small' : fill === 'board' ? 'board' : 'frame';

/** Pojezd na přední hraně stropu: strop o jeho šířku ustoupí. */
export const onTopEdge = (sl: { readonly system: SlidingSystem }) => sl.system === 'front';
