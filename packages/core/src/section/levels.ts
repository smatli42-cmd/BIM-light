// Výšky v kresbě řezu a pohledu (rozhodnutí 19, ČSN 01 3420): kóta nejvyššího bodu konstrukcí vlevo mimo budovu.
// Úrovně podlaží se do kresby (tisk, PDF, výkresy, AI) nekreslí – jsou to modré pomocné značky jen na obrazovce
// (pokyn uživatele 2026-12-19, vzor Revit Levels; geometrie section/storey-levels.ts, kreslí je okno řezu).
// Čára z položky `levelDim.top`, velikosti a zápis jako výškové kóty (`levelDim.mark`, `levelDim.text`; základy 11, 29).
import type { Primitive } from '../drawing/primitives.ts';
import { levelLook } from '../level-dim/look.ts';
import { drawLevelSymbol, LEVEL_ARM } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { GraphicsResult } from '../style/graphics.ts';
import type { SectionRange } from './types.ts';

export interface LevelsInput {
  /** Šířka kresby (mm modelu) – čáry podlaží ji přesahují. */
  readonly u0: number;
  readonly u1: number;
  /** Nejvyšší bod konstrukcí (kóta navíc), null = žádné prvky. */
  readonly top: number | null;
  readonly range: SectionRange | null;
  readonly scale: number;
  readonly g: GraphicsResult;
}

/** Místo vlevo za kresbou (mm na papíře) pro kótu nejvyššího bodu (a kótu terénu vedle ní). */
export const LEVEL_LEFT = 18;

const inRange = (z: number, r: SectionRange | null) => !r || (z >= r.bottom - 1e-6 && z <= r.top + 1e-6);

/** Kóta nejvyššího bodu konstrukcí v rozsahu výšky řezu (položka levelDim.top). */
export function drawLevels(i: LevelsInput): Primitive[] {
  const k = i.scale;
  const markX = i.u0 - LEVEL_LEFT * k + (LEVEL_LEFT / 2) * k;
  const top = i.top;
  const item = i.g.item('levelDim.top');
  if (top === null || !item || !inRange(top, i.range)) return [];
  // Značka i hodnota čarou a barvou této položky, velikosti a zápis jako ostatní výškové kóty.
  const base = levelLook(i.g);
  const look = { ...base, mark: item.stroke, text: item.stroke.color };
  const points = [
    { x: markX - look.markSize * LEVEL_ARM * k, y: top },
    { x: i.u0, y: top },
  ];
  const text = elevationText(top, look.format);
  return [
    { kind: 'line', points, closed: false, stroke: item.stroke, source: { role: 'úroveň vrcholu' } },
    ...drawLevelSymbol({ x: markX, z: top, text, below: false, filled: look.filled }, look, k, {
      role: 'výšková kóta',
    }),
  ];
}
