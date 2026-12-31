// Vrstva napojeného stropu jako hranoly nad sebou: mezi dvěma výškami platí jeden hranol jen tehdy, když jeho boky běží
// rovně. Kde rovina střechy protne svislou hranu stropu uvnitř vrstvy, se vrstva po výšce rozdělí.
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LayerPrism } from './clip.ts';
import type { HalfSpace } from './joint.ts';

/** Líc vrstvy ve výšce z. */
export type FaceAt = (z: number) => readonly PlanePolygon[];

const at = (pts: readonly Vec2[], z: number): Vec3[] => pts.map((p) => ({ x: p.x, y: p.y, z }));

/** Horní obrys pootočený tak, aby hrana k spodního a horního líce byla rovnoběžná; null = líce mají jiný tvar. */
export function matchedRing(bottom: readonly Vec2[], top: readonly Vec2[]): Vec2[] | null {
  const n = bottom.length;
  if (top.length !== n) return null;
  const turned = (s: number) => bottom.map((_, i) => top[(i + s) % n] as Vec2);
  const apart = (r: readonly Vec2[]) =>
    r.reduce((d, p, i) => d + Math.hypot(p.x - (bottom[i] as Vec2).x, p.y - (bottom[i] as Vec2).y), 0);
  const best = bottom.map((_, s) => turned(s)).reduce((a, b) => (apart(b) < apart(a) ? b : a));
  const dir = (r: readonly Vec2[], i: number) => {
    const [a, b] = [r[i] as Vec2, r[(i + 1) % n] as Vec2];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  const parallel = bottom.every((_, i) => {
    const [a, b] = [dir(bottom, i), dir(best, i)];
    return a.x * b.x + a.y * b.y > 0.99999;
  });
  return parallel ? best : null;
}

/** O kolik smí být líc uprostřed výšky jinde než rovný bok (mm). */
const STRAIGHT = 0.2;

/** Hranoly mezi výškami z0 a z1; null = tvar se cestou mění. */
function between(faceAt: FaceAt, z0: number, z1: number): LayerPrism[] | null {
  const [bottom, top] = [faceAt(z0), faceAt(z1)];
  if (bottom.length !== top.length || [...bottom, ...top].some((p) => p.holes.length)) return null;
  const left = top.map((p) => p.outer);
  const pairs = bottom.flatMap((b): [readonly Vec2[], Vec2[]][] => {
    const i = left.findIndex((t) => matchedRing(b.outer, t));
    const t = i < 0 ? null : matchedRing(b.outer, left.splice(i, 1)[0] ?? []);
    return t ? [[b.outer, t]] : [];
  });
  if (pairs.length < bottom.length) return null;
  const mid = pairs.map(([b, t]): PlanePolygon => ({
    outer: b.map((p, i) => ({ x: (p.x + (t[i] as Vec2).x) / 2, y: (p.y + (t[i] as Vec2).y) / 2 })),
    holes: [],
  }));
  const round = mid.reduce(
    (l, { outer }) =>
      l +
      outer.reduce((s, p, i) => {
        const q = outer[(i + 1) % outer.length] as Vec2;
        return s + Math.hypot(q.x - p.x, q.y - p.y);
      }, 0),
    0,
  );
  const real = polygonsArea(faceAt((z0 + z1) / 2));
  if (Math.abs(real - polygonsArea(mid)) > STRAIGHT * round) return null;
  return pairs.map(([b, t]) => ({ bottom: at(b, z0), top: at(t, z1) }));
}

/** Víc dělení už znamená složitý tvar, který složí dílky z trojúhelníků. */
const MOST = 6;

/** Výšky uvnitř vrstvy, ve kterých některá rovina protne svislou hranu obrysu. */
export function breaks(
  zones: readonly { readonly corners: readonly Vec2[]; readonly keeps: readonly HalfSpace[] }[],
  z0: number,
  z1: number,
): number[] {
  const all = zones.flatMap(({ corners, keeps }) =>
    keeps.flatMap(({ n, k }) =>
      Math.abs(n.z) < 1e-9 ? [] : corners.map((p) => (k - n.x * p.x - n.y * p.y) / n.z),
    ),
  );
  return all
    .filter((z) => z > z0 + 0.1 && z < z1 - 0.1)
    .sort((a, b) => a - b)
    .filter((z, i, l) => !i || z - (l[i - 1] as number) > 0.1);
}

/** Vrstva z hranolů nad sebou; null = nejde tak složit. */
export function stackedBody(
  faceAt: FaceAt,
  z0: number,
  z1: number,
  inner: () => readonly number[],
): LayerPrism[] | null {
  const one = between(faceAt, z0, z1);
  if (one) return one;
  const zs = inner();
  if (!zs.length || zs.length > MOST) return null;
  const out: LayerPrism[] = [];
  const levels = [z0, ...zs, z1];
  for (let i = 1; i < levels.length; i++) {
    const part = between(faceAt, levels[i - 1] as number, levels[i] as number);
    if (!part) return null;
    out.push(...part);
  }
  return out;
}
