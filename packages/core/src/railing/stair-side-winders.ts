// Trasa zábradlí po straně schodiště se zabíhavými stupni (S4a): okraj ramen a podest jedné strany souvisle,
// výška spodku po délce okraje – na rameni po průsečících okraje s předními hranami stupňů (u kosých stupňů
// je krok po okraji jiný než b, sklon se mění), před ramenem plynulé zalomení o jeden stupeň (jako u rovného
// ramene, stair-side.ts), na podestě nášlap podesty.
import type { Vec3 } from '../covering/frame.ts';
import { add, dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from '../stair/geometry.ts';
import { segmentDirs } from '../stair/path.ts';
import { stationsOn } from '../stair/plan-winders.ts';
import { pointAtLength, polyLength } from '../stair/polyline.ts';
import { offsetPolyline } from './offset.ts';
import type { RailingSide } from './types.ts';

interface Knot {
  readonly s: number;
  readonly z: number;
}

/** Čára strany (osa ramen posunutá), prodloužená o stupně, které se nevešly do čáry. */
export function sideLine(g: StairGeometry, width: number, side: RailingSide, inset: number): Vec2[] {
  const c = g.center;
  const pts = offsetPolyline(c, (side === 'left' ? 1 : -1) * (width / 2 - inset));
  const last = g.layout.runs[g.layout.runs.length - 1];
  const dirs = segmentDirs(c);
  const li = dirs.length - 1;
  const e = last?.edges[last.edges.length - 1];
  if (e) {
    const d = dirs[li] as Vec2;
    const end = dot(sub(mul(add(e[0], e[1]), 0.5), c[li] as Vec2), d);
    const tEnd = dot(sub(pts[li + 1] as Vec2, c[li] as Vec2), d);
    if (end > tEnd + 0.5) pts[li + 1] = add(pts[li + 1] as Vec2, mul(d, end - tEnd));
  }
  return pts;
}

/** Výšky ramen po délce čáry strany (zalomení o stupeň před nástupem, konec na výstupu). */
function runKnots(g: StairGeometry, line: readonly Vec2[]): Knot[][] {
  const h = g.steps.riser;
  return g.layout.runs.map((run) => {
    const st = stationsOn(run, line);
    const first = (st[1] ?? (st[0] as number) + g.steps.tread) - (st[0] as number);
    const knots: Knot[] = [{ s: (st[0] as number) - first, z: run.zStart }];
    st.forEach((s, j) => knots.push({ s, z: run.zStart + Math.min(run.risers, j + 1) * h }));
    return knots;
  });
}

/** Body spodku zábradlí po straně schodiště se zabíhavými stupni. */
export function winderSidePath(g: StairGeometry, width: number, side: RailingSide, inset: number): Vec3[] {
  const line = sideLine(g, width, side, inset);
  const runs = runKnots(g, line);
  const zAt = (s: number): number => {
    let z = g.bottom;
    for (const k of runs) {
      const a = k[0] as Knot;
      const b = k[k.length - 1] as Knot;
      if (s >= b.s) z = b.z;
      else if (s >= a.s) {
        const i = k.findIndex((x) => x.s > s);
        const p = k[i - 1] as Knot;
        const q = k[i] as Knot;
        return p.z + ((s - p.s) / Math.max(1e-9, q.s - p.s)) * (q.z - p.z);
      } else return z;
    }
    return z;
  };
  const L = polyLength(line);
  const marks: { s: number; keep: boolean }[] = [];
  let acc = 0;
  line.forEach((p, i) => {
    if (i > 0) acc += dist(line[i - 1] as Vec2, p);
    marks.push({ s: acc, keep: true });
  });
  for (const k of runs)
    for (const x of k) if (x.s > 0.5 && x.s < L - 0.5) marks.push({ s: x.s, keep: false });
  marks.sort((a, b) => a.s - b.s);
  const pts = marks.map((m) => ({ ...pointAtLength(line, m.s), z: zAt(m.s), keep: m.keep, s: m.s }));
  const out: (Vec3 & { keep: boolean; s: number })[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.s - p.s) < 0.01 && Math.abs(last.z - p.z) < 0.01) continue;
    out.push(p);
  }
  // Body na hranách, které leží na přímce se sousedy (rovná část ramene), se vynechají.
  const slim = out.filter((p, i) => {
    const a = out[i - 1];
    const b = out[i + 1];
    if (p.keep || !a || !b) return true;
    const k = (p.s - a.s) / Math.max(1e-9, b.s - a.s);
    const straight = Math.abs(a.z + k * (b.z - a.z) - p.z) < 0.01;
    const inLine = dist(add(a, mul(sub(b, a), k)), p) < 0.01;
    return !(straight && inLine);
  });
  return slim.map((p) => ({ x: p.x, y: p.y, z: p.z }));
}
