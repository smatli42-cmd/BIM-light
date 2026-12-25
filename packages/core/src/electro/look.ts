// Vzhled elektro prvku z položek kresby `electro.*` (NZ6): značka, popisky a odkazová čára z funkce grafiky
// (6 pater, základ 11), velikosti na papíře z voleb (základ 29).
import type { Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { cleanFontName } from '../style/drawing-font.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { GraphicView } from '../view/types.ts';
import { electroFacts } from './facts.ts';
import type { BoardParts } from './symbol.ts';
import type { ElectroElement } from './types.ts';

export interface ElectroTextLook {
  readonly size: number;
  readonly color: string;
  readonly font: string | null;
}

/** Hotový vzhled jednoho prvku; null = část se nekreslí. */
export interface ElectroLook {
  readonly visible: boolean;
  readonly symbol: Stroke | null;
  /** Velikost značky na papíře (mm), když ji prvek nemá vlastní. */
  readonly symbolSize: number;
  readonly board: BoardParts;
  readonly leader: Stroke | null;
  readonly mark: ElectroTextLook | null;
  readonly height: ElectroTextLook | null;
}

function textLook(g: GraphicsResult, key: 'electro.mark' | 'electro.height'): ElectroTextLook | null {
  const s = g.itemState(key);
  if (!s.visible) return null;
  const font = cleanFontName(String(s.options['font'] ?? ''));
  return { size: Number(s.options['size']), color: s.color, font };
}

export const electroLook = (g: GraphicsResult): ElectroLook => ({
  visible: g.effect.visible,
  symbol: g.item('electro.symbol')?.stroke ?? null,
  symbolSize: Number(g.itemState('electro.symbol').options['size']),
  board: { mark: g.item('electro.boardMark') !== null, face: g.item('electro.boardFace') !== null },
  leader: g.item('electro.leader')?.stroke ?? null,
  mark: textLook(g, 'electro.mark'),
  height: textLook(g, 'electro.height'),
});

/** Vzhled prvku v pohledu (6 pater i s přepisem prvku) – pro zásah myší a obrys výběru. */
export const electroLookIn = (m: Model, view: GraphicView, el: ElectroElement): ElectroLook =>
  electroLook(resolveGraphics(m.display, view, electroFacts(m, el)));

/** Velikost značky v pohledu na papíře (mm): vlastní velikost prvku, jinak položka `electro.symbol`. */
export const electroSymbolSize = (m: Model, view: GraphicView, el: ElectroElement): number =>
  el.symbol?.size ?? electroLookIn(m, view, el).symbolSize;
