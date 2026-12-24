// Drobné přejetí křivky u ostrého rohu (STAV-tvary-3d P): hladký přechod vede každým bodem obrysu vlastní křivku, a tak
// se body u rohu můžou mezi zadanými obrysy o kousek předběhnout. Taková smyčka nebo návrat po téže hraně se srovná,
// aby plášť neměl přeložené plošky; větší křížení zůstane jako chyba.
import type { Vec2 } from '../geometry/index.ts';
import { segmentsCrossAt } from '../profile/contour.ts';
import { signedArea } from '../slab/geometry.ts';

/** Největší plocha smyčky (mm²), která se jen srovná, a kolik bodů smí mít. */
const [LOOP, LOOP_POINTS] = [2, 7];
/** Nejdelší návrat po téže hraně (mm); návrat = směr se otočí skoro o 180° (kosinus). */
const [SPIKE, BACK] = [6, -0.98];

const at = (pts: readonly Vec2[], i: number) => pts[(i + pts.length) % pts.length] as Vec2;
const gap = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y);

/** Vypuklý obrys nemůže protnout sám sebe – kontrola průniku se u něj nedělá. */
export function convex(pts: readonly Vec2[]): boolean {
  return pts.every((b, i) => {
    const [a, d] = [at(pts, i - 1), at(pts, i + 1)];
    return (b.x - a.x) * (d.y - b.y) - (b.y - a.y) * (d.x - b.x) > -1e-6;
  });
}

/** Nejbližší bod od `i` ve směru `step`, který neleží na témže místě. */
function apart(pts: readonly Vec2[], i: number, step: 1 | -1): Vec2 {
  for (let k = 1; k < pts.length; k++) {
    const q = at(pts, i + k * step);
    if (gap(q, at(pts, i)) > 1e-6) return q;
  }
  return at(pts, i);
}

/** Bod, ve kterém se obrys vrací po téže hraně, se stáhne na bližšího souseda. */
function withoutSpikes(list: readonly Vec2[]): readonly Vec2[] {
  let pts = list;
  for (let i = 0; i < pts.length; i++) {
    const [a, b, d] = [apart(pts, i, -1), at(pts, i), apart(pts, i, 1)];
    const [l, m] = [gap(a, b), gap(b, d)];
    const cos = ((b.x - a.x) * (d.x - b.x) + (b.y - a.y) * (d.y - b.y)) / (l * m || 1);
    if (cos > BACK || Math.min(l, m) > SPIKE) continue;
    // Stáhnou se i body, které leží na témže místě.
    pts = pts.map((p) => (gap(p, b) > 1e-6 ? p : l < m ? a : d));
  }
  return pts;
}

/** Smyčka, kde se obrys kříží, se stáhne do místa křížení. */
function withoutLoops(list: readonly Vec2[]): readonly Vec2[] {
  const n = list.length;
  const pts = [...list];
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j <= i + LOOP_POINTS && j < i + n - 1; j++) {
      const x = segmentsCrossAt(at(pts, i), at(pts, i + 1), at(pts, j), at(pts, j + 1));
      const own = Array.from({ length: j - i }, (_, k) => i + 1 + k);
      if (!x || Math.abs(signedArea([x, ...own.map((k) => at(pts, k))])) > LOOP) continue;
      for (const k of own) pts[k % n] = x;
    }
  return pts;
}

/** Obrys bez drobných smyček u rohů, s `tidy` i bez návratů po téže hraně; počet bodů se nemění. */
export function untangled(pts: readonly Vec2[], tidy: boolean): readonly Vec2[] {
  const straight = tidy ? withoutSpikes(pts) : pts;
  return convex(straight) ? straight : withoutLoops(straight);
}
