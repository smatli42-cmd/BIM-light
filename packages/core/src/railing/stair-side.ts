// Trasa zábradlí po straně schodiště (katalog-schodiste 30, 31): okraj ramen a podest jedné strany souvisle
// (osa ramen posunutá o polovinu šířky minus odsazení). Výška spodku = přední hrany stupňů na rameni, nášlap
// na podestě; přechod šikmá → vodorovná plynulým zalomením: přímka přes přední hrany se protne s podestou
// o jeden stupeň před první podstupnicí ramene (Revit / Archicad gooseneck). Ve vnitřním rohu bez podesty
// zůstane svislý skok o výšku stupně.
import type { Vec3 } from '../covering/frame.ts';
import { add, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from '../stair/geometry.ts';
import { segmentDirs } from '../stair/path.ts';
import { offsetPolyline } from './offset.ts';
import type { RailingSide } from './types.ts';
import { winderSidePath } from './stair-side-winders.ts';
import { edgeSidePath } from './stair-side-edges.ts';
import type { Stair } from '../stair/types.ts';

/** Výška spodku zábradlí na úseku i osy ramen podle polohy t (mm od bodu osy i ve směru úseku). */
function zOnSegment(g: StairGeometry, i: number): { z: (t: number) => number; breaks: number[] } {
  const dir = segmentDirs(g.center)[i] as Vec2;
  const run = g.layout.runs.find((r) => r.segment === i);
  if (!run) {
    const before = g.layout.runs.filter((r) => r.segment < i).pop();
    const z = before ? before.zEnd : g.bottom;
    return { z: () => z, breaks: [] };
  }
  const from = dot(sub(run.start, g.center[i] as Vec2), dir);
  const { rise: h, going: b } = run;
  const z0 = run.zStart;
  const z1 = run.zEnd;
  // Rameno o jedné výšce mezi podestami nemá délku: pod hranou stupně z0, od ní z1 (RD-7).
  if (!b) return { z: (t) => (t < from - 0.5 ? z0 : z1), breaks: [from] };
  return {
    z: (t) => Math.max(z0, Math.min(z1, z0 + h + ((t - from) * h) / b)),
    // Úrovně výstupu dosáhne o výšku dřív, když je poslední stupeň v úrovni podlahy (flush).
    breaks: [from - b, from + (run.risers - 1) * b, from + run.treads * b],
  };
}

/** Trasa po straně schodiště: stopa po zónách po okrajích kostry (K1a-1, zabíhavé zóny K1c), stopa z čáry
 * z osy ramen posunuté o polovinu šířky. */
export function stairSide(g: StairGeometry, s: Stair, side: RailingSide, inset: number): Vec3[] {
  return s.footprintFrom === 'zones' ? edgeSidePath(g, side, inset) : stairSidePath(g, s.width, side, inset);
}

/** Body spodku zábradlí po straně schodiště (souřadnice ±0, z = nášlap / přední hrany stupňů). */
export function stairSidePath(g: StairGeometry, width: number, side: RailingSide, inset: number): Vec3[] {
  if (g.layout.runs.some((r) => r.winders)) return winderSidePath(g, width, side, inset);
  const c = g.center;
  const dirs = segmentDirs(c);
  const pts = offsetPolyline(c, (side === 'left' ? 1 : -1) * (width / 2 - inset));
  // Poslední rameno prodloužené stupni, které se do čáry nevešly (layout.overflow).
  const lastRun = g.layout.runs[g.layout.runs.length - 1];
  const li = dirs.length - 1;
  if (lastRun && lastRun.segment === li) {
    const d = dirs[li] as Vec2;
    const end = dot(sub(lastRun.start, c[li] as Vec2), d) + lastRun.treads * lastRun.going;
    const tEnd = dot(sub(pts[li + 1] as Vec2, c[li] as Vec2), d);
    if (end > tEnd + 0.5) pts[li + 1] = add(pts[li + 1] as Vec2, mul(d, end - tEnd));
  }
  const out: Vec3[] = [];
  const push = (p: Vec2, z: number) => {
    const last = out[out.length - 1];
    if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.01 && Math.abs(last.z - z) < 0.01) return;
    out.push({ x: p.x, y: p.y, z });
  };
  dirs.forEach((d, i) => {
    const a = pts[i] as Vec2;
    const bp = pts[i + 1] as Vec2;
    const o = c[i] as Vec2;
    const ta = dot(sub(a, o), d);
    const tb = dot(sub(bp, o), d);
    const { z, breaks } = zOnSegment(g, i);
    push(a, z(ta));
    for (const t of breaks.filter((x) => x > ta + 0.5 && x < tb - 0.5).sort((x, y) => x - y))
      push(add(a, mul(d, t - ta)), z(t));
    push(bp, z(tb));
  });
  return out;
}
