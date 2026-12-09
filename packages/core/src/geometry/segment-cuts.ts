// Průsečíky úsečky s mnohoúhelníkem jako parametry po úsečce (ořez čar v půdorysu).
import { cross, sub, type Vec2 } from './vec.ts';

/** Parametry t (0…1) průsečíků úsečky p → q s hranami mnohoúhelníku. */
export function segmentCuts(p: Vec2, q: Vec2, poly: readonly Vec2[]): number[] {
  const d = sub(q, p);
  const out: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i] as Vec2, poly[(i + 1) % poly.length] as Vec2];
    const e = sub(b, a);
    const den = cross(d, e);
    if (Math.abs(den) < 1e-9) continue;
    const t = cross(sub(a, p), e) / den;
    const u = cross(sub(a, p), d) / den;
    if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) out.push(t);
  }
  return out;
}
