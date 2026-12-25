// Textové primitivum hodnoty výškové kóty: výška a písmo z položky `levelDim.text`, barva hotová z grafiky.
import type { Primitive, PrimitiveSource } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LevelLook } from './look.ts';

export const levelText = (
  look: Pick<LevelLook, 'textSize' | 'font'>,
  color: string,
  at: Vec2,
  text: string,
  source: PrimitiveSource,
  align?: 'left' | 'right',
): Primitive => ({
  kind: 'text',
  at,
  text,
  heightMm: look.textSize,
  angle: 0,
  color,
  ...(look.font && { font: look.font }),
  ...(align && { align }),
  source,
});
