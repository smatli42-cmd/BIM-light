// Světlost otvoru v jedné hloubce stěny jako uzavřený obrys (x, z) – tvar okna rozšířený nebo zúžený ostěním
// (window/cut.ts, Profile). Obrysy téhož tvaru mají v každé hloubce i s každým posunem stejný počet bodů ve stejném
// pořadí, takže se z nich dá složit těleso (solid.ts).
import type { Vec2 } from '../geometry/index.ts';
import type { Profile } from '../window/cut.ts';

const EPS = 1e-6;

interface Corners {
  /** Pořadí bodů obrysu v pravé dolní, pravé horní, levé horní a levé dolní části (krajní body patří oběma). */
  readonly rightLow: readonly number[];
  readonly rightUp: readonly number[];
  readonly leftUp: readonly number[];
  readonly leftLow: readonly number[];
}

/** Bod s největší hodnotou `far`; při shodě ten s větší `then`. */
function extreme(pts: readonly Vec2[], far: (q: Vec2) => number, then: (q: Vec2) => number): number {
  let best = 0;
  pts.forEach((q, i) => {
    const b = pts[best] as Vec2;
    const d = far(q) - far(b);
    if (d > EPS || (Math.abs(d) <= EPS && then(q) > then(b) + EPS)) best = i;
  });
  return best;
}

function corners(pts: readonly Vec2[]): Corners {
  const n = pts.length;
  const [x, y] = [(q: Vec2) => q.x, (q: Vec2) => q.y];
  const neg = (k: (q: Vec2) => number) => (q: Vec2) => -k(q);
  const walk = (a: number, b: number) => Array.from({ length: ((b - a + n) % n) + 1 }, (_, i) => (a + i) % n);
  return {
    rightLow: walk(extreme(pts, neg(y), x), extreme(pts, x, neg(y))),
    rightUp: walk(extreme(pts, x, y), extreme(pts, y, x)),
    leftUp: walk(extreme(pts, y, neg(x)), extreme(pts, neg(x), y)),
    leftLow: walk(extreme(pts, neg(x), neg(y)), extreme(pts, neg(y), neg(x))),
  };
}

/** Obrys světlosti v hloubce `v` proti směru hodin (x v pohledu ze strany otvírání, z nad spodkem otvoru). */
export function ringAt(pr: Profile, v: number): Vec2[] {
  const { outline } = pr;
  const d = pr.delta(v);
  const c = corners(outline);
  // Rozšíření nahoře spodek nezvedá; stěna přes rám (záporné) spustí celý tvar, ne pod spodek otvoru.
  const down = Math.min(0, d.top);
  const move = (ids: readonly number[], dx: number, dz: number) =>
    ids.map((i) => {
      const q = outline[i] as Vec2;
      return { x: q.x + dx, y: Math.max(0, q.y + dz) };
    });
  return [
    ...move(c.rightLow, d.right, down),
    ...move(c.rightUp, d.right, d.top),
    ...move(c.leftUp, -d.left, d.top),
    ...move(c.leftLow, -d.left, down),
  ];
}

/** Výškový rozsah obrysu ve svislici `x`, nebo null mimo obrys. */
export function columnAt(ring: readonly Vec2[], x: number): readonly [number, number] | null {
  let [lo, hi] = [Infinity, -Infinity];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    if (Math.min(a.x, b.x) > x || Math.max(a.x, b.x) < x) return;
    const flat = Math.abs(b.x - a.x) < 1e-9;
    const zs = flat ? [a.y, b.y] : [a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y)];
    lo = Math.min(lo, ...zs);
    hi = Math.max(hi, ...zs);
  });
  return hi - lo > EPS ? [lo, hi] : null;
}

/** Úseky hloubky [v0, v1], ve kterých se světlost mění plynule (mezi zlomy ostění). */
export function depthSteps(pr: Profile, v0: number, v1: number): [number, number][] {
  // Zlomy k sobě blíž než setina mm (zaokrouhlení) jsou jeden.
  const inner = pr.breaks.filter(
    (b, i, all) => b > v0 + 0.01 && b < v1 - 0.01 && !(b - (all[i - 1] ?? -Infinity) < 0.01),
  );
  const at = [v0, ...inner, v1];
  return at.slice(1).map((b, i) => [at[i] as number, b]);
}

/** Plocha obrysu (mm²). */
export const ringArea = (ring: readonly Vec2[]): number =>
  Math.abs(
    ring.reduce((s, a, i) => {
      const b = ring[(i + 1) % ring.length] as Vec2;
      return s + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;
