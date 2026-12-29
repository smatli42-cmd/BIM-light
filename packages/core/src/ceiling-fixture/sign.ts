// Značka zařízení v podhledu (maketa podhledů, kresba.js): skutečný obrys a v něm kříž bodovky, střed závěsného svítidla,
// štěrbiny výustky, úhlopříčky dvířek nebo písmeno hlásiče. Stejná je v pohledu na strop i v legendě.
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import type { FixtureBody } from '../electro/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { ring } from './place.ts';

export interface SignPlace {
  readonly at: Vec2;
  readonly ex: Vec2;
  readonly stroke: Stroke;
  readonly source: PrimitiveSource;
  /** Kolik mm kresby je 1 mm na papíře (výška písmene). */
  readonly scale: number;
}

/** Podíl z poloměru: ramena kříže, střed závěsného svítidla, výška písmene k průměru. */
const [ARM, DOT, LETTER] = [0.7, 0.19, 0.6] as const;

export function fixtureSign(b: FixtureBody, p: SignPlace): Primitive[] {
  const { at, ex, stroke, source } = p;
  const world = (x: number, y: number): Vec2 => ({
    x: at.x + ex.x * x - ex.y * y,
    y: at.y + ex.y * x + ex.x * y,
  });
  const line = (points: readonly Vec2[], closed = false): Primitive => ({
    ...{ kind: 'line', points, closed, stroke, source },
  });
  const cross = (x: number, y: number) => [
    line([world(-x, -y), world(x, y)]),
    line([world(-x, y), world(x, -y)]),
  ];
  const [w, d] = [b.width / 2, b.depth / 2];
  const inside = (): Primitive[] => {
    switch (b.sign) {
      case 'cross':
        return cross(w * ARM, w * ARM);
      case 'panel':
        return cross(w, d);
      case 'slots':
        return [-d / 3, d / 3].map((y) => line([world(-w, y), world(w, y)]));
      case 'dot': {
        const dot = ring({ round: true, width: b.width * DOT, depth: b.width * DOT }, at, ex);
        return [{ kind: 'fill', polygon: dot, color: stroke.color, transparency: 0, source }];
      }
      case 'letter': {
        const heightMm = (b.width * LETTER) / p.scale;
        return [{ kind: 'text', at, text: 'H', heightMm, angle: 0, color: stroke.color, source }];
      }
      default:
        return [];
    }
  };
  const outline = ring(b, at, ex);
  const mask = { ...source, role: SYMBOL_MASK_ROLE };
  return [
    { kind: 'fill', polygon: outline, color: MASK_COLOR, transparency: 0, source: mask },
    line(outline, true),
    ...inside(),
  ];
}
