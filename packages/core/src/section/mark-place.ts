// Rozsunutí značek řezů (mezery recepce 3, bod 3): velikost šipky a písmene drží výška popisu (základ 29),
// takže v hrubém měřítku se značky řezů skoro na jedné přímce překrývají. Ozdoba konce (šipka + písmeno)
// se pak posune po přímce řezu ven, dokud nenajde volné místo, a s koncem ji spojí tenká odkazová čára –
// stejně jako Revit / Archicad odsadí značku od konce řezu. Samotný řez zůstává beze změny.
import { add, mul, type Vec2 } from '../geometry/index.ts';

/** Obsazený obdélník v souřadnicích modelu. */
export interface MarkRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Násobky výšky popisu: délka tlusté úsečky, délka šipky, hrot, výška písmene. */
export const MARK_SIZES = { end: 3, arrow: 2.4, head: 0.8, letter: 2 } as const;
const { arrow: ARROW, letter: LETTER } = MARK_SIZES;
/** Krok posunu a nejvíc kroků (pak značka zůstane u konce). */
const STEP = 0.5;
const MAX_STEPS = 40;

const rectOf = (pts: readonly Vec2[], pad: Vec2): MarkRect => ({
  x0: Math.min(...pts.map((p) => p.x)) - pad.x,
  y0: Math.min(...pts.map((p) => p.y)) - pad.y,
  x1: Math.max(...pts.map((p) => p.x)) + pad.x,
  y1: Math.max(...pts.map((p) => p.y)) + pad.y,
});

/** Obdélník šipky a písmene s patou v `base`, směr pohledu `look`, výška popisu v modelu `h`. */
export function endRect(base: Vec2, look: Vec2, h: number, text: string): MarkRect {
  const letter = add(base, mul(look, (ARROW + LETTER * 0.7) * h));
  const arrow = rectOf([base, add(base, mul(look, ARROW * h))], { x: 0.4 * h, y: 0.4 * h });
  const half = { x: 0.75 * h * LETTER * 0.5 * Math.max(1, text.length), y: 0.55 * h * LETTER };
  const txt = rectOf([letter], half);
  return {
    x0: Math.min(arrow.x0, txt.x0),
    y0: Math.min(arrow.y0, txt.y0),
    x1: Math.max(arrow.x1, txt.x1),
    y1: Math.max(arrow.y1, txt.y1),
  };
}

const meets = (a: MarkRect, b: MarkRect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Pata ozdoby konce `end`: první volné místo po přímce řezu ven (`out`, jednotkový), obsadí ho v `taken`.
 * Bez volného místa zůstane u konce.
 */
export function placeEnd(end: Vec2, out: Vec2, look: Vec2, h: number, text: string, taken: MarkRect[]): Vec2 {
  for (let k = 0; k <= MAX_STEPS; k++) {
    const base = add(end, mul(out, k * STEP * h));
    const r = endRect(base, look, h, text);
    if (taken.some((t) => meets(t, r))) continue;
    taken.push(r);
    return base;
  }
  taken.push(endRect(end, look, h, text));
  return end;
}
