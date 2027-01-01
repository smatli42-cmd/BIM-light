// Rozměry stínění jako data (návrh venkovních žaluzií, Co říká praxe a Rozhodl Code): výška svazku podle výšky
// žaluzie z katalogu výrobce, schránky rolet a míry profilů. Bez jména výrobce; jiná řada = jiná tabulka.
import type { ShadingKind } from './types.ts';

/** Řádek: největší výška žaluzie i se svazkem (mm) a výška svazku (mm). */
export type StackRow = readonly [height: number, stack: number];

const rows = (stacks: readonly number[]): readonly StackRow[] =>
  stacks.map((stack, i) => [500 + 100 * i, stack] as const);

export interface BlindSpec {
  /** Výšky svazku s motorem od výšky 500 po 100 mm. */
  readonly stacks: readonly StackRow[];
  /** Hloubka lamely a rozteč lamel (mm). */
  readonly slat: number;
  readonly pitch: number;
  /** Největší plocha s motorem (m²). */
  readonly maxArea: number;
  /** Vnitřní hloubka kastlíku podle výrobců (mm), zdroje v docs/STAV-zaluzie.md 20. */
  readonly depth: number;
}

/* prettier-ignore */
export const BLINDS: Readonly<Record<'Z-90' | 'C-80' | 'Z-70', BlindSpec>> = {
  'Z-90': {
    stacks: rows([
      145, 155, 160, 165, 170, 180, 185, 190, 190, 200, 205, 210, 215, 225, 230, 235, 235, 245,
      250, 255, 260, 270, 275, 280, 280, 290, 295, 300, 305, 315, 320, 325, 325, 335, 340, 345,
    ]),
    slat: 90, pitch: 80, maxArea: 24, depth: 130,
  },
  'C-80': {
    stacks: rows([
      150, 160, 165, 175, 175, 185, 190, 200, 205, 210, 215, 225, 230, 235, 245, 250, 255, 260,
      270, 275, 285, 285, 295, 300, 310, 315, 320, 325, 335, 340, 345, 355, 360, 365, 370, 380,
    ]),
    slat: 80, pitch: 68, maxArea: 24, depth: 130,
  },
  'Z-70': {
    stacks: rows([
      155, 160, 165, 175, 185, 185, 195, 205, 210, 215, 225, 230, 240, 245, 250, 260, 265, 270,
      280, 290, 290, 300, 310, 315, 320, 330, 335, 345, 350, 355, 365, 370, 375, 385, 395, 395,
    ]),
    slat: 70, pitch: 60, maxArea: 18, depth: 120,
  },
};

/** Čtvercové schránky rolety: největší výška i se schránkou a její strana (mm). */
export const ROLLER_BOXES: readonly StackRow[] = [
  [1170, 125],
  [1500, 138],
  [1990, 150],
  [2620, 165],
  [3160, 180],
  [4250, 205],
];

/** Lamela rolety: tloušťka a rozteč vodorovných spár (mm); látka screenu nemá spáry. */
export const ROLLER_SLAT = { thickness: 9, pitch: 40 } as const;
/** Hřídel, na který se roleta nebo látka navíjí, a spodní lišta [hloubka, výška] (mm). */
export const SHAFT = 40;
export const ROLL_BAR = [14, 40] as const;

/** Box screenu (mm), výška i hloubka. */
export const SCREEN_BOX = 110;

export const isBlind = (k: ShadingKind): k is keyof typeof BLINDS => k in BLINDS;

/** Rezerva na držák nad svazkem (mm). */
export const RESERVE = 20;
/** Vnitřní hloubka kastlíku žaluzie, která ji nemá zapsanou (mm). Neměnit: změnily by se kastlíky v hotových projektech. */
export const BLIND_DEPTH = 130;
/** Nejmenší rozumná izolace za kastlíkem (mm); pod ní upozornění. */
export const MIN_REAR = 30;

/** Horní nosič [hloubka, výška], spodní lišta a vodicí lišta [po šířce okna, do hloubky] (mm). */
export const HEAD_RAIL = [58, 56] as const;
export const BOTTOM_BAR = 13;
export const RAIL = [20, 21] as const;
/** Pouzdro zapuštěné lišty (mm). */
export const RAIL_CASE = [23, 25] as const;

/** Barva desek kastlíku ve 3D (izolační deska). */
export const BOARD_COLOR = '#c9bfa5';

/** Vyráběné rozměry žaluzie: šířka od–do (mm), klika do (m²); výšku hlídá tabulka svazků. */
export const LIMITS = { minWidth: 600, maxWidth: 6000, crankArea: 8 } as const;
