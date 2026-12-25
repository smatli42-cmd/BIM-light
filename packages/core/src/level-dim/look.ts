// Vzhled výškové kóty z položek kresby `levelDim.*` (NZ6): značka a hodnota z funkce grafiky (6 pater, základ 11),
// velikosti, zápis čísla a slova terénu z voleb. Jedno místo pro řez, pohled, půdorys i dotazy pro AI.
import type { Stroke } from '../drawing/primitives.ts';
import { annotationFacts } from '../section/facts.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { cleanFontName } from '../style/drawing-font.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { GraphicView } from '../view/types.ts';
import type { LevelFormat } from './format.ts';

/** Slova kóty terénu (RT = rostlý, UT = upravený terén) a které řádky se píší. */
export interface TerrainLabels {
  readonly rt: string;
  readonly ut: string;
  readonly show: 'both' | 'rt' | 'ut';
}

/** Hotový vzhled výškové kóty; null = část se nekreslí. */
export interface LevelLook {
  readonly visible: boolean;
  readonly mark: Stroke | null;
  /** Výška trojúhelníku na papíře (mm). */
  readonly markSize: number;
  /** I relativní kóta plná. */
  readonly filled: boolean;
  /** Barva hodnoty. */
  readonly text: string | null;
  readonly textSize: number;
  readonly font: string | null;
  readonly format: LevelFormat;
  /** Slova kóty terénu; null = kóta terénu se nekreslí. */
  readonly terrain: TerrainLabels | null;
}

export function levelLook(g: GraphicsResult): LevelLook {
  const [mark, text, terrain] = [
    g.itemState('levelDim.mark'),
    g.itemState('levelDim.text'),
    g.itemState('levelDim.terrain'),
  ];
  const words = terrain.options as unknown as TerrainLabels;
  return {
    visible: g.effect.visible,
    mark: mark.visible ? { pen: mark.pen, color: mark.color, lineType: mark.lineType } : null,
    markSize: Number(mark.options['size']),
    filled: mark.options['filled'] === true,
    text: text.visible ? text.color : null,
    textSize: Number(text.options['size']),
    font: cleanFontName(String(text.options['font'] ?? '')),
    format: {
      decimals: Number(text.options['decimals']),
      sign: text.options['sign'] as LevelFormat['sign'],
      zero: text.options['zero'] as LevelFormat['zero'],
    },
    terrain: terrain.visible ? words : null,
  };
}

/** Kreslí se z kóty aspoň jedna část? Kóta terénu jen se zapnutou položkou `levelDim.terrain`. */
export const levelLookShown = (l: LevelLook, terrain: boolean): boolean =>
  l.visible && (l.mark !== null || l.text !== null) && (!terrain || l.terrain !== null);

/** Vzhled kóty s danými fakty v pohledu nebo řezu. */
export const levelLookIn = (display: DisplaySettings, view: GraphicView, f: ElementFacts): LevelLook =>
  levelLook(resolveGraphics(display, view, f));

/** Vzhled výškových kót pohledu bez konkrétní kóty (vkládání, náhled pod kurzorem). */
export const viewLevelLook = (display: DisplaySettings, view: GraphicView): LevelLook =>
  levelLookIn(display, view, annotationFacts('', 'dimension', { kind: 'levelDim' }));
