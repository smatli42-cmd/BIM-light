// Zakončení odkazové čáry (tečka, šipka) – společné popisce prvku a popisce 2D kresby.
import type { Vec2 } from '../geometry/index.ts';
import type { LeaderMarks } from './draw.ts';

/** Poloměr tečky na hrotu popisky (mm na papíře; ČSN: ukazovací čára končí na ploše tečkou). */
const DOT = 0.6;
/** Délka a půlšířka šipky na hrotu popisky (mm na papíře, ISO 129-1: šipka 15°, délka 2,5). */
const ARROW = { length: 2.5, half: 0.6 } as const;

function dot(c: Vec2, scale: number): Vec2[] {
  const r = DOT * scale;
  return Array.from({ length: 12 }, (_, i) => ({
    x: c.x + r * Math.cos((i * Math.PI) / 6),
    y: c.y + r * Math.sin((i * Math.PI) / 6),
  }));
}

/** Plná šipka hrotem v `tip`, osa směrem k `toward`. */
function arrow(tip: Vec2, toward: Vec2, scale: number): Vec2[] {
  const dx = toward.x - tip.x;
  const dy = toward.y - tip.y;
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const [bx, by] = [tip.x + ux * ARROW.length * scale, tip.y + uy * ARROW.length * scale];
  const h = ARROW.half * scale;
  return [tip, { x: bx - uy * h, y: by + ux * h }, { x: bx + uy * h, y: by - ux * h }];
}

/** Zakončení v měřítku výkresu. */
export const leaderMarks =
  (scale: number): LeaderMarks =>
  (end, tip, toward) =>
    end === 'arrow' ? arrow(tip, toward, scale) : dot(tip, scale);
