// 3D tělesa schodiště (S1: železobetonová monolitická deska; schodnice v S5). Každý stupeň je konvexní hranol:
// průřez v rovině ramene (nášlap nahoře, podhled desky dole – rovnoběžný se sklonem, tloušťka kolmo; u nástupu
// oříznutý podlahou) protažený přes šířku ramene. Podesta = deska tloušťky typu pod horním lícem.
import type { Vec3 } from '../covering/frame.ts';
import { add, leftNormal, mul, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';

export interface StairSolid {
  /** Stěny konvexního tělesa (vrcholy, normála ven). */
  readonly faces: readonly (readonly Vec3[])[];
  /** Klíč dílu: run:1:tread:3, landing:2. */
  readonly key: string;
}

const p3 = (p: Vec2, z: number): Vec3 => ({ x: p.x, y: p.y, z });

/** Otočí stěny tak, aby normála mířila od těžiště tělesa. */
function outward(faces: Vec3[][]): Vec3[][] {
  const all = faces.flat();
  const c = all.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 });
  const k = 1 / all.length;
  const cen = { x: c.x * k, y: c.y * k, z: c.z * k };
  return faces.map((f) => {
    let nx = 0;
    let ny = 0;
    let nz = 0;
    f.forEach((p, i) => {
      const q = f[(i + 1) % f.length] as Vec3;
      nx += (p.y - q.y) * (p.z + q.z);
      ny += (p.z - q.z) * (p.x + q.x);
      nz += (p.x - q.x) * (p.y + q.y);
    });
    const m = f[0] as Vec3;
    const dot = nx * (m.x - cen.x) + ny * (m.y - cen.y) + nz * (m.z - cen.z);
    return dot < 0 ? [...f].reverse() : f;
  });
}

/** Hranol mezi dvěma stejnými mnohoúhelníky (dno a víko, vrcholy po sobě). */
function prism(a: Vec3[], b: Vec3[]): Vec3[][] {
  const sides = a.map((p, i) => {
    const j = (i + 1) % a.length;
    return [p, a[j] as Vec3, b[j] as Vec3, b[i] as Vec3];
  });
  return outward([a, b, ...sides]);
}

/** Průřez stupně v souřadnicích (u podél ramene, z) – konvexní mnohoúhelník. */
function treadSection(u0: number, u1: number, top: number, soffit: (u: number) => number, floor: number) {
  const zb = (u: number) => Math.min(top - 10, Math.max(soffit(u), floor));
  const pts: [number, number][] = [[u0, zb(u0)]];
  const s0 = soffit(u0);
  const s1 = soffit(u1);
  if (s0 < floor && s1 > floor) pts.push([u0 + ((floor - s0) / (s1 - s0)) * (u1 - u0), floor]);
  pts.push([u1, zb(u1)], [u1, top], [u0, top]);
  return pts;
}

function runSolids(g: StairGeometry, run: StairRun, width: number): StairSolid[] {
  const { riser: h, tread: b } = g.steps;
  const t = g.type.slabThickness / Math.cos(Math.atan2(h, b));
  const soffit = (u: number) => run.zStart + h + (u * h) / b - t;
  const floor = run.index === 0 ? g.bottom : run.zStart - g.type.slabThickness;
  const n = mul(leftNormal(run.dir), width / 2);
  const at = (u: number, z: number, side: number) =>
    p3(add(add(run.start, mul(run.dir, u)), mul(n, side)), z);
  const out: StairSolid[] = [];
  for (let i = 1; i <= run.treads; i++) {
    const sec = treadSection((i - 1) * b, i * b, run.zStart + i * h, soffit, floor);
    const faces = prism(
      sec.map(([u, z]) => at(u, z, -1)),
      sec.map(([u, z]) => at(u, z, 1)),
    );
    out.push({ faces, key: `run:${run.index + 1}:tread:${i}` });
  }
  return out;
}

/** Tělesa celého schodiště (ramena po stupních, podesty). */
export function stairSolids(g: StairGeometry, width: number): StairSolid[] {
  const T = g.type.slabThickness;
  const landings = g.layout.landings.map((l, i) => ({
    key: `landing:${i + 1}`,
    faces: prism(
      l.outline.map((p) => p3(p, l.z - T)),
      l.outline.map((p) => p3(p, l.z)),
    ),
  }));
  return [...g.layout.runs.flatMap((r) => runSolids(g, r, width)), ...landings];
}

/** Trojúhelníky tělesa (vějíř z prvního vrcholu stěny). */
export const stairTriangles = (s: StairSolid): [Vec3, Vec3, Vec3][] =>
  s.faces.flatMap((f) => f.slice(1, -1).map((q, i) => [f[0], q, f[i + 2]] as [Vec3, Vec3, Vec3]));
