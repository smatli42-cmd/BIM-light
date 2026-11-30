// Umístění čísla kóty: natočení čitelné zdola a zprava, odsazení nad kótovací čarou podle nastavení kót
// stylu (mezera + polovina výšky čísla, na papíře – základ 29). Rozděleno z layout.ts (základ 33).
import { add, angleOf, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';

/** Natočení textu tak, aby se četl zdola nebo zprava. */
export function readableAngle(dir: Vec2): number {
  let a = angleOf(dir);
  if (a > Math.PI / 2 + 1e-9) a -= Math.PI;
  if (a <= -Math.PI / 2 + 1e-9) a += Math.PI;
  return a;
}

/** Vzdálenost středu čísla od kótovací čáry (mezera + polovina výšky) na papíře. */
export const textOffset = (s: DimensionSettings): number => s.textGap + s.textHeight / 2;

/** Střed čísla nad kótovací čarou a místo řádku pod ní. */
export function textPlace(a: Vec2, b: Vec2, k: number, paper: DimensionSettings) {
  const angle = readableAngle(sub(b, a));
  const up = leftNormal({ x: Math.cos(angle), y: Math.sin(angle) });
  const m = mul(add(a, b), 0.5);
  const off = textOffset(paper) * k;
  return { textAt: add(m, mul(up, off)), textAngle: angle, belowAt: sub(m, mul(up, off)) };
}
