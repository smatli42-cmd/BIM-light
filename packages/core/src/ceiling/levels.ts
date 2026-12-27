// Plochy úrovní podhledu v půdorysu (návrh podhledů, kap. 3): základní leží vespod, později přidaná vyhrává. Pás po
// obvodu vznikne z vnějšího obrysu, ostatní úrovně mají vlastní tvar oříznutý podhledem.
import { intersectPolys, planePolygon, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { add, cross, dist, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { minus } from './minus.ts';
import { ringPoints } from './ring.ts';
import { edgesOf, insidePolys, ringsOf, toSegment } from './segments.ts';
import type { CeilingLevel } from './types.ts';

const left = (d: Vec2): Vec2 => ({ x: -d.y, y: d.x });

/** Plocha do vzdálenosti `width` od vnějšího obrysu; u koutu dovnitř se pruhy protáhnou, aby se potkaly. */
export function bandPolys(plan: readonly PlanePolygon[], width: number): PlanePolygon[] {
  const strips = plan.flatMap((p) => {
    const ring = signedArea(p.outer) >= 0 ? p.outer : [...p.outer].reverse();
    const edges = edgesOf(ring).filter(([a, b]) => dist(a, b) > 0.01);
    const dirs = edges.map(([a, b]) => norm(sub(b, a)));
    /** Protažení za roh mezi hranami `i` a další: jen u rohu, který trčí do místnosti. */
    const reach = (i: number) => {
      const [d, e] = [dirs[i], dirs[(i + 1) % dirs.length]] as [Vec2, Vec2];
      const turn = Math.atan2(cross(d, e), d.x * e.x + d.y * e.y);
      return turn < 0 ? width * Math.min(2, Math.tan(-turn / 2)) : 0;
    };
    return edges.map(([a, b], i) => {
      const d = dirs[i] as Vec2;
      const n = mul(left(d), width);
      const p0 = sub(a, mul(d, reach((i - 1 + edges.length) % edges.length)));
      const p1 = add(b, mul(d, reach(i)));
      return [p0, p1, add(p1, n), add(p0, n)];
    });
  });
  return strips.length ? intersectPolys(plan, unionRings(strips)) : [];
}

/** Roh ležící na okraji podhledu nebo mimo něj se nezaobluje: úroveň tam navazuje na stěnu. */
export const cornerStays =
  (plan: readonly PlanePolygon[]) =>
  (p: Vec2): boolean =>
    !insidePolys(p, plan) ||
    ringsOf(plan)
      .flatMap(edgesOf)
      .some((e) => toSegment(p, e) < 1);

/** Tvar úrovně oříznutý podhledem, ještě bez úrovní nad ní. */
export const levelShape = (plan: readonly PlanePolygon[], l: CeilingLevel): PlanePolygon[] =>
  l.shape.kind === 'band'
    ? bandPolys(plan, l.shape.width)
    : intersectPolys(plan, planePolygon(ringPoints(l.shape, cornerStays(plan))));

/** Viditelné plochy: `[základní, úroveň 1, úroveň 2…]`, každá bez toho, co leží nad ní. */
export function levelPlans(plan: readonly PlanePolygon[], levels: readonly CeilingLevel[]): PlanePolygon[][] {
  const shapes = [[...plan], ...levels.map((l) => levelShape(plan, l))];
  return shapes.map((s, i) => shapes.slice(i + 1).reduce((rest, over) => minus(rest, over), s));
}
