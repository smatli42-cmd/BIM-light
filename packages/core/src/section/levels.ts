// Výšky v kresbě řezu a pohledu (rozhodnutí 19, ČSN 01 3420): kóta nejvyššího bodu konstrukcí vlevo mimo budovu.
// Úrovně podlaží se do kresby (tisk, PDF, výkresy, AI) nekreslí – jsou to modré pomocné značky jen na obrazovce
// (pokyn uživatele 2026-12-19, vzor Revit Levels; geometrie section/storey-levels.ts, kreslí je okno řezu).
// Velikosti na papíře (základ 29: `paperSizes.levelMark`, `levelText`), pero a barva z funkce grafiky (základ 11).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { drawLevelSymbol, LEVEL_ARM, levelMarkSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PaperSizes } from '../style/types.ts';
import type { SectionRange } from './types.ts';

export interface LevelsInput {
  /** Šířka kresby (mm modelu) – čáry podlaží ji přesahují. */
  readonly u0: number;
  readonly u1: number;
  /** Nejvyšší bod konstrukcí (kóta navíc), null = žádné prvky. */
  readonly top: number | null;
  readonly range: SectionRange | null;
  readonly scale: number;
  readonly sizes: PaperSizes;
  readonly g: ElementGraphics;
  /** Styl vyplňuje i relativní kóty (Ardit); ČSN = nevyplněné. */
  readonly filled: boolean;
}

/** Místo vlevo za kresbou (mm na papíře) pro kótu nejvyššího bodu (a kótu terénu vedle ní). */
export const LEVEL_LEFT = 18;

const inRange = (z: number, r: SectionRange | null) => !r || (z >= r.bottom - 1e-6 && z <= r.top + 1e-6);

const mark = (i: LevelsInput, x: number, z: number, text: string) =>
  drawLevelSymbol({ x, z, text, below: false, filled: i.filled }, i.sizes, i.scale, i.g.effect, {
    role: 'výšková kóta',
  });

/** Kóta nejvyššího bodu konstrukcí v rozsahu výšky řezu. */
export function drawLevels(i: LevelsInput): Primitive[] {
  const k = i.scale;
  const markX = i.u0 - LEVEL_LEFT * k + (LEVEL_LEFT / 2) * k;
  const top = i.top;
  if (top === null || !inRange(top, i.range)) return [];
  const points = [
    { x: markX - levelMarkSize(i.sizes) * LEVEL_ARM * k, y: top },
    { x: i.u0, y: top },
  ];
  const g = i.g.effect;
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' };
  return [
    { kind: 'line', points, closed: false, stroke, source: { role: 'úroveň vrcholu' } },
    ...mark(i, markX, top, elevationText(top)),
  ];
}
