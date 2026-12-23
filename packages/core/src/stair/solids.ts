// 3D tělesa schodiště: monolitické (ŽB deska) zde, schodnicové, konzolové a s bočními schodnicemi
// v solids-assembled.ts (připomínka uživatele 2026-12-02). Každý stupeň je konvexní hranol:
// průřez v rovině ramene (nášlap nahoře, podhled desky dole – rovnoběžný se sklonem, tloušťka kolmo; u nástupu
// oříznutý podlahou) protažený přes šířku ramene. Podesta = deska tloušťky typu pod horním lícem.
import { arcMonolith } from './solids-arc.ts';
import type { Vec3 } from '../covering/frame.ts';
import { add, dot, leftNormal, mid, mul, sub } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { kneeSec, landingNear } from './parts/body-landing.ts';
import { assemblySolids } from './parts/solids.ts';
import { assembledSolids } from './solids-assembled.ts';
import { withCustomSolids } from './solids-custom.ts';
import { winderMonolith } from './solids-winders.ts';
import { p3, prism, slabParts } from './prism.ts';
export { p3, prism } from './prism.ts';

export interface StairSolid {
  /** Stěny konvexního tělesa (vrcholy, normála ven). */
  readonly faces: readonly (readonly Vec3[])[];
  /** Klíč dílu: run:1:tread:3, landing:2, run:1:stringer:1:3. */
  readonly key: string;
  /** Materiál dílu (chybí = materiál konstrukce typu). */
  readonly materialId?: string | null;
  /** Díl skladby, ze kterého těleso je (K2); chybí u dosavadní konstrukce a podpor. */
  readonly partId?: string;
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
  // Rameno o jedné výšce mezi podestami nemá nášlap ani těleso (sklon by byl dělení nulou, RD-7).
  if (!run.treads) return [];
  const { rise: h, going: b } = run;
  const t = g.type.slabThickness / Math.cos(Math.atan2(h, b));
  // Spodní líc = čára kořenů stupňů (vnitřní rohy) posunutá o tloušťku kolmo – stejně jako skladba (body.ts).
  const soffit = (u: number) => run.zStart + (u * h) / b - t;
  const floor = run.index === 0 ? g.bottom : run.zStart - g.type.slabThickness;
  const n = mul(leftNormal(run.dir), width / 2);
  const at = (u: number, z: number, side: number) =>
    p3(add(add(run.start, mul(run.dir, u)), mul(n, side)), z);
  const out: StairSolid[] = [];
  // Hrany a úrovně z kostry: stupně ramene nemusí být po stejném b ani h (špendlíky, zaměřené schodiště).
  const us = run.edges.map(([l, r]) => dot(sub(mid(l, r), run.start), run.dir));
  const zs = g.layout.treads.filter((x) => x.run === run.index).map((x) => x.z);
  // Atyp stupně (K3): klín monolitu zůstane jen pod nášlapem nižšího stupně (pás desky); stupeň je hranol po obrysu.
  const f = g.skeleton.flights[run.index];
  const custom = new Map(
    g.skeleton.steps.filter((x) => x.custom && x.outline && x.flight === run.index).map((x) => [x.number, x]),
  );
  for (let i = 1; i <= run.treads; i++) {
    const own = custom.get((f?.firstStep ?? 1) + i - 1);
    const top = (zs[i - 1] as number) - (own?.rise ?? 0);
    if (own && top <= floor + 10) continue;
    const sec = treadSection(us[i - 1] as number, us[i] as number, top, soffit, floor);
    const faces = prism(
      sec.map(([u, z]) => at(u, z, -1)),
      sec.map(([u, z]) => at(u, z, 1)),
    );
    out.push({ faces, key: `run:${run.index + 1}:tread:${i}` });
  }
  // Konec ramene na podestě: spodní líc ramene přejde do spodního líce podesty v průsečíku (hlášení 2026-12-09).
  const landing = landingNear(g.layout.landings, run, us[run.treads] as number, run.zEnd);
  const knee =
    landing && kneeSec(run, landing, us[run.treads] as number, soffit, run.zEnd - g.type.slabThickness);
  if (knee) {
    const faces = prism(
      knee.map(([u, z]) => at(u, z, -1)),
      knee.map(([u, z]) => at(u, z, 1)),
    );
    out.push({ faces, key: `run:${run.index + 1}:landing` });
  }
  return out;
}

/** Tělesa celého schodiště: podle skladby (parts/), jinak podle konstrukce typu (monolit zde, ostatní v solids-assembled.ts). */
export function stairSolids(g: StairGeometry): StairSolid[] {
  const base = g.type.assembly?.parts.length
    ? assemblySolids(g, g.type.assembly)
    : g.type.structure === 'slab'
      ? monolithSolids(g)
      : assembledSolids(g);
  return withCustomSolids(g, base);
}

/** Monolitické: ramena po stupních, podesty deskou. */
function monolithSolids(g: StairGeometry): StairSolid[] {
  const T = g.type.slabThickness;
  const landings = g.layout.landings.flatMap((l, i) =>
    slabParts(`landing:${i + 1}`, l.outline, l.z - T, l.z),
  );
  const runs = g.layout.runs.flatMap((r) =>
    r.arc ? arcMonolith(g, r) : r.winders ? winderMonolith(g, r) : runSolids(g, r, r.width),
  );
  return [...runs, ...landings];
}

/** Trojúhelníky tělesa (vějíř z prvního vrcholu stěny). */
export const stairTriangles = (s: StairSolid): [Vec3, Vec3, Vec3][] =>
  s.faces.flatMap((f) => f.slice(1, -1).map((q, i) => [f[0], q, f[i + 2]] as [Vec3, Vec3, Vec3]));
