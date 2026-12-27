// Obrys podhledu a jeho úrovní z úseček a oblouků (P4): uložené jsou body, vyboulení oblouků a poloměr rohů, na body
// se obrys rozloží až tady. Oblouk má dost dílků na to, aby výkres i těleso byly hladké.
import { pathPolyline, type BulgePath } from '../geometry/bulge-path.ts';
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import { cutCorners, filletCut } from '../drafting/ops/corners.ts';
import { signedArea } from '../slab/geometry.ts';
import type { CeilingRing } from './types.ts';

/** Krok rozkladu oblouku (°); u malého poloměru hrubší, ať dílek není kratší než 2 mm. */
const STEP = 3;
const SHORT = 2;

const pathOf = (r: CeilingRing): BulgePath => ({
  points: r.points,
  bulges: r.points.map((_, i) => r.bulges?.[i] ?? 0),
  closed: true,
});
const isArc = (r: CeilingRing, i: number) => Math.abs(r.bulges?.[i] ?? 0) > 1e-9;
export const hasArcs = (r: CeilingRing): boolean => r.points.some((_, i) => isArc(r, i));

/** Tangens poloviny lomu v rohu mezi dvěma úsečkami; 0 = roh, který se nezaobluje. */
function halfTan(r: CeilingRing, i: number, sharp: (p: Vec2) => boolean): number {
  const n = r.points.length;
  const at = (k: number) => r.points[(k + n) % n] as Vec2;
  if (isArc(r, (i - 1 + n) % n) || isArc(r, i) || sharp(at(i))) return 0;
  const [u, v] = [norm(sub(at(i), at(i - 1))), norm(sub(at(i + 1), at(i)))];
  const turn = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
  return Math.PI - turn < 1e-6 ? 0 : Math.tan(turn / 2);
}

const never = () => false;

/** Největší poloměr, který se na všechny zaoblované rohy vejde (mm). */
export function maxRadius(r: CeilingRing, sharp: (p: Vec2) => boolean = never): number {
  const n = r.points.length;
  const tans = r.points.map((_, i) => halfTan(r, i, sharp));
  const fits = r.points.map((p, i) => {
    const t = (tans[i] as number) + (tans[(i + 1) % n] as number);
    return t > 1e-9 ? dist(p, r.points[(i + 1) % n] as Vec2) / t : Infinity;
  });
  const least = Math.min(...fits);
  return Number.isFinite(least) ? least : 0;
}

/** Obrys jako body: oblouky rozložené, rohy zaoblené poloměrem (nejvýš tím, který se vejde). */
export function ringPoints(r: CeilingRing, sharp: (p: Vec2) => boolean = never): Vec2[] {
  let path = pathOf(r);
  const radius = Math.min(r.radius ?? 0, maxRadius(r, sharp));
  if (radius > 0.5) {
    const fillet = filletCut(radius * (1 - 1e-9));
    // Od konce, aby pořadí zbylých rohů zůstalo; ostrý roh se přeskočí.
    for (let i = r.points.length - 1; i >= 0; i--)
      if (halfTan(r, i, sharp) > 0) path = cutCorners(path, fillet, i) ?? path;
  }
  if (!path.bulges.some((b) => Math.abs(b) > 1e-9)) return [...r.points];
  const small = radius > 0 ? (Math.asin(Math.min(1, SHORT / 2 / radius)) * 360) / Math.PI : 0;
  const pts = pathPolyline(path, Math.max(STEP, small));
  return pts.filter((p, i) => dist(p, pts[(i + 1) % pts.length] as Vec2) > 1e-6);
}

/** Obrys proti směru hodin; oblouky se při otočení pořadí převrátí. */
export function counterClockwise<T extends CeilingRing>(r: T): T {
  return signedArea(ringPoints({ points: r.points, ...(r.bulges && { bulges: r.bulges }) })) >= 0
    ? r
    : reversed(r);
}

function reversed<T extends CeilingRing>(r: T): T {
  const n = r.points.length;
  const { bulges } = r;
  return {
    ...r,
    points: [...r.points].reverse(),
    ...(bulges && { bulges: r.points.map((_, i) => -(bulges[(2 * n - 2 - i) % n] ?? 0)) }),
  };
}

/** Obrys po zobrazení bodů shodností nebo stejnoměrným zvětšením; zrcadlení převrátí i oblouky. */
export function mapRing<T extends CeilingRing>(r: T, map: (p: Vec2) => Vec2): T {
  const [o, x, y] = [map({ x: 0, y: 0 }), map({ x: 1000, y: 0 }), map({ x: 0, y: 1000 })];
  const turned = { ...r, points: r.points.map(map) };
  if (cross(sub(x, o), sub(y, o)) > 0) return turned;
  const { bulges } = r;
  // Zrcadlení otočí směr obíhání i vypouklost, otočení pořadí pak obojí vrátí.
  return reversed({ ...turned, ...(bulges && { bulges: bulges.map((b) => -b) }) });
}

/** Tvar bez oblouků a poloměru jen s body; prázdná pole se neukládají. */
export function ringOf(points: readonly Vec2[], bulges?: readonly number[], radius?: number): CeilingRing {
  return {
    points,
    ...(bulges?.some((b) => Math.abs(b) > 1e-9) && { bulges }),
    ...(radius !== undefined && radius > 0 && { radius }),
  };
}
