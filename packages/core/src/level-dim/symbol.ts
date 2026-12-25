// Značka výškové kóty podle ČSN 01 3420 (praporek): rovnoramenný pravoúhlý trojúhelník (vrcholový úhel 90°)
// hrotem na kótované úrovni, vodorovné raménko na úrovni (širší než trojúhelník), text nad trojúhelníkem
// (u praporku pod hranou pod ním). Relativní kóta nevyplněná, absolutní (Bpv) a terén plná; styl může
// vyplňovat vždy (Ardit). Velikost na papíře (základ 29), pero a barva z položek `levelDim.*` (look.ts).
import type { Primitive, PrimitiveSource } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { PaperSizes } from '../style/types.ts';
import type { LevelLook } from './look.ts';
import { levelText } from './text.ts';
import { drawLevelArrow } from './arrow.ts';
import type { LevelArmSide, LevelMarker } from './types.ts';

/** Raménko je o tolik širší než polovina trojúhelníku (× výška trojúhelníku). */
export const LEVEL_ARM = 1.6;

export interface LevelSymbol {
  /** Bod na kótované úrovni (mm výkresu řezu): x po výkrese, z výška. */
  readonly x: number;
  readonly z: number;
  readonly text: string;
  readonly below: boolean;
  readonly filled: boolean;
  /** Tvar značky; chybí = praporek. Šipka: strana ramene a lom (mm papíru), level-dim/arrow.ts. */
  readonly marker?: LevelMarker;
  readonly side?: LevelArmSide;
  readonly rise?: number;
}

/** Výška trojúhelníku na papíře (mm); starší balíček zobrazení bez ní = výška popisu. */
export const levelMarkSize = (sizes: PaperSizes): number => sizes.levelMark ?? sizes.labelText;

/** Výška textu výškové kóty na papíře (drobný, vzor Arditu); starší balíček = výška popisu. */
export const levelTextSize = (sizes: PaperSizes): number => sizes.levelText ?? sizes.labelText;

export function drawLevelSymbol(
  m: LevelSymbol,
  look: LevelLook,
  scale: number,
  source: PrimitiveSource,
): Primitive[] {
  if (m.marker === 'arrow') return drawLevelArrow(m, look, scale, source);
  const h = look.markSize * scale;
  const dir = m.below ? -1 : 1;
  const base = m.z + dir * h;
  // Vrcholový úhel 90° → polovina základny = výška.
  const tri = [
    { x: m.x, y: m.z },
    { x: m.x - h, y: base },
    { x: m.x + h, y: base },
  ];
  const { mark, text } = look;
  const line = (points: Vec2[], closed: boolean): Primitive[] =>
    mark ? [{ kind: 'line', points, closed, stroke: mark, source }] : [];
  return [
    ...(m.filled && mark
      ? [{ kind: 'fill', polygon: tri, color: mark.color, transparency: 0, source } as const]
      : []),
    ...line(tri, true),
    ...line(
      [
        { x: m.x - LEVEL_ARM * h, y: m.z },
        { x: m.x + LEVEL_ARM * h, y: m.z },
      ],
      false,
    ),
    ...(text
      ? [levelText(look, text, { x: m.x, y: base + dir * look.textSize * scale * 0.9 }, m.text, source)]
      : []),
  ];
}
