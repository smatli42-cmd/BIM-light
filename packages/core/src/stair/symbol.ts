// Půdorysná značka schodiště z položek kresby (navrh-schodiste-2 část 5.1, 5.2; doplňky E8, E10; rozhodnutí
// U2, U4; návrh nastavení zobrazení, etapa NZ5): „nastavení značky patří stylu pohledu, ne schodišti“ – styl
// i místní úprava pohledu ji mění položkami stair.breakLine, stair.walkLine, stair.label, stair.numbers
// a stair.upper (draw-items.ts, příkaz display.setItems). Tovární hodnoty podle ČSN 01 3420.
import type { Stroke } from '../drawing/primitives.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { StairPlanDisplay } from './types.ts';

export type BreakShape = 'zigzag' | 'double' | 'single';

/** Zlom v rovině řezu; velikosti v mm papíru. */
export interface BreakMark {
  readonly stroke: Stroke;
  readonly shape: BreakShape;
  /** Polovina šířky zalomení a jeho výška. */
  readonly size: number;
  /** Mezera dvojité čáry. */
  readonly gap: number;
}

/** Výstupní čára; velikosti v mm papíru, 0 = bez značky. */
export interface WalkMark {
  readonly stroke: Stroke;
  /** Část nad rovinou řezu; null = nekreslí se. */
  readonly above: Stroke | null;
  /** Jedna čára i přes podestu; jinak každé rameno zvlášť (E8). */
  readonly overLanding: boolean;
  readonly circle: number;
  readonly arrow: number;
}

/** Hodnoty značky pro kresbu; null = součást se nekreslí. */
export interface StairSymbol {
  readonly breakLine: BreakMark | null;
  readonly walk: WalkMark | null;
  /** Popis: po ramenech n × h × b (ČSN, U2), nebo jeden za celé schodiště. */
  readonly label: 'flights' | 'whole' | null;
  /** Čísla stupňů: krajní v rameni / všechna; průběžně od nejnižšího podlaží (K1c), nebo každé od 1. */
  readonly numbers: { readonly which: 'ends' | 'all'; readonly numbering: 'building' | 'stair' } | null;
  /** Podlaží nad: celé schodiště (E10), nebo jen část nad zlomem podlaží nástupu (E12). */
  readonly upper: 'whole' | 'fromBreak' | null;
}

/** Zlom schodiště: tvar smí určit sám typ (Ardit „Čára řezu“), jinak položka; skrytá položka = bez zlomu. */
export const breakMarkOf = (brk: BreakMark | null, own: StairPlanDisplay['cutLine']): BreakMark | null =>
  !brk || own === 'none' ? null : own === 'default' ? brk : { ...brk, shape: own };

/** Značka schodiště podle grafiky prvku v pohledu (katalog volby zaručuje, tvar kontroluje příkaz). */
export function stairSymbolOf(gx: ElementGraphics): StairSymbol {
  const [brk, walk, label, numbers, upper] = [
    gx.item('stair.breakLine'),
    gx.item('stair.walkLine'),
    gx.item('stair.label'),
    gx.item('stair.numbers'),
    gx.item('stair.upper'),
  ];
  return {
    breakLine: brk && {
      stroke: brk.stroke,
      shape: brk.options.shape as BreakShape,
      size: brk.options.size as number,
      gap: brk.options.gap as number,
    },
    walk: walk && {
      stroke: walk.stroke,
      above: gx.item('stair.walkLineAbove')?.stroke ?? null,
      overLanding: walk.options.overLanding === true,
      circle: walk.options.circle as number,
      arrow: walk.options.arrow as number,
    },
    label: label && (label.options.content as 'flights' | 'whole'),
    numbers: numbers && {
      which: numbers.options.which as 'ends' | 'all',
      numbering: numbers.options.numbering as 'building' | 'stair',
    },
    upper: upper && (upper.options.extent as 'whole' | 'fromBreak'),
  };
}
