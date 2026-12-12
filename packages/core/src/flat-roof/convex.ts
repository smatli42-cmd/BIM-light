// Pomocné výpočty spádové plochy: lineární funkce v půdorysu a řez konvexního mnohoúhelníku přímkou.
import type { Vec2 } from '../geometry/index.ts';

/** Lineární funkce v půdorysu: hodnota = a·x + b·y + c (mm přírůstku tloušťky). */
export interface Lin {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export const evalLin = (f: Lin, p: Vec2): number => f.a * p.x + f.b * p.y + f.c;
export const subLin = (f: Lin, g: Lin): Lin => ({ a: f.a - g.a, b: f.b - g.b, c: f.c - g.c });

/** Plocha se znaménkem (kladná = proti směru hodin). */
export function area(poly: readonly Vec2[]): number {
  let s = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] ?? p;
    s += p.x * q.y - q.x * p.y;
  });
  return s / 2;
}

export function centroid(poly: readonly Vec2[]): Vec2 {
  const n = poly.length || 1;
  return poly.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
}

/**
 * Rozdělí konvexní mnohoúhelník funkcí g na část g ≥ 0 a část g < 0 (každá konvexní, prázdná = []).
 * Body na přímce g = 0 patří oběma částem.
 */
export function splitConvex(poly: readonly Vec2[], g: Lin): [Vec2[], Vec2[]] {
  const pos: Vec2[] = [];
  const neg: Vec2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec2;
    const gp = evalLin(g, p);
    const gq = evalLin(g, q);
    if (gp >= 0) pos.push(p);
    if (gp <= 0) neg.push(p);
    if ((gp > 0 && gq < 0) || (gp < 0 && gq > 0)) {
      const t = gp / (gp - gq);
      const x = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
      pos.push(x);
      neg.push(x);
    }
  });
  const ok = (r: Vec2[]) => (r.length >= 3 && Math.abs(area(r)) > 0.5 ? r : []);
  return [ok(pos), ok(neg)];
}

/** Leží bod uvnitř mnohoúhelníku? (paprsková metoda) */
export function insidePolygon(p: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
