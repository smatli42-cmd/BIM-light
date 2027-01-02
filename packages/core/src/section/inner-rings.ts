// Obrysy schované celé uvnitř jiného obrysu (vrstvy střechy nad sebou, prvky za prvky): sjednocení ani odečtení
// s nimi dá totéž co bez nich, ale knihovna na průniky prochází každou jejich hranu.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { boxOfRings, ringBox, type RingBox } from './ring-box.ts';

type Ring = readonly Vec2[];

/** Obsah konvexního obrysu se znaménkem oběhu; 0 = obrys není konvexní (nebo nemá plochu). */
function convexArea(r: Ring): number {
  let [area, turn, flips, dir] = [0, 0, 0, 0];
  for (let i = 0; i < r.length; i++) {
    const [a, b, c] = [r[i], r[(i + 1) % r.length], r[(i + 2) % r.length]] as [Vec2, Vec2, Vec2];
    const k = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (k * turn < 0) return 0;
    if (k) turn = k;
    // Konvexní obrys mění směr po x jen dvakrát (hvězda se stejným smyslem otáčení víckrát).
    const d = Math.sign(b.x - a.x);
    if (d && dir && d !== dir) flips++;
    if (d) dir = d;
    area += a.x * b.y - b.x * a.y;
  }
  return flips > 2 ? 0 : area / 2;
}

/** Leží všechny body na obrysu nebo uvnitř konvexního obrysu `r` (oběh `sign`)? */
function holds(r: Ring, sign: number, pts: Ring): boolean {
  let a = r[r.length - 1] as Vec2;
  for (const b of r) {
    const [ex, ey] = [b.x - a.x, b.y - a.y];
    for (const p of pts) if ((ex * (p.y - a.y) - ey * (p.x - a.x)) * sign < 0) return false;
    a = b;
  }
  return true;
}

const boxHolds = (a: RingBox, b: RingBox) => a.x0 <= b.x0 && a.y0 <= b.y0 && a.x1 >= b.x1 && a.y1 >= b.y1;

/** Obrysy bez těch, které celé leží uvnitř jednoho konvexního z ostatních (ze stejných zůstane první). */
export function withoutInner<R extends Ring>(rings: readonly R[]): readonly R[] {
  if (rings.length < 2) return rings;
  const all = rings.map((ring, i) => ({ ring, i, area: convexArea(ring), box: ringBox(ring) }));
  const kept: typeof all = [];
  for (const x of [...all].sort((p, q) => Math.abs(q.area) - Math.abs(p.area) || p.i - q.i)) {
    const inner = kept.some((k) => k.area && boxHolds(k.box, x.box) && holds(k.ring, k.area, x.ring));
    if (!inner) kept.push(x);
  }
  // Nekonvexní obrys má plochu 0 a řadí se na konec: pohltit ho může konvexní, on sám nepohltí nic.
  return kept.length === rings.length ? rings : kept.sort((p, q) => p.i - q.i).map((x) => x.ring);
}

/** Zakryje jeden z obrysů celou plochu (rozdíl by byl prázdný)? */
export function coversAll(rings: readonly Ring[], polys: readonly PlanePolygon[]): boolean {
  const box = boxOfRings(polys.map((p) => p.outer));
  return rings.some((r) => {
    if (!boxHolds(ringBox(r), box)) return false;
    const area = convexArea(r);
    return area !== 0 && polys.every((p) => holds(r, area, p.outer));
  });
}
