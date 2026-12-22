// 3D tělesa monolitického ramene po oblouku (etapa K4a; navrh-schodiste-2 část 2.8 „meze“: plochy dvojí
// křivosti po ploškách): podhled je šroubová plocha – výška závisí jen na úhlu (čára kořenů stupňů po výstupní
// čáře snížená o tloušťku desky kolmo ke sklonu na výstupní čáře). Každý stupeň se rozdělí na úzké výseče
// (nejvýš 3°); výseč je těleso s rovnou stupnicí, svislými boky a podhledem ze dvou trojúhelníků (rovinné
// plošky). U nástupu podhled oříznutý podlahou, pod stupnicí aspoň 10 mm.
import type { Vec3 } from '../covering/frame.ts';
import { add, rotate, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { outward } from './prism.ts';
import { treadTop } from './run-steps.ts';
import { arcRest, dropFlat, endLanding, planeKnee } from './solids-knee.ts';
import type { StairSolid } from './solids.ts';
import { kneeKey, type MonoOpts } from './solids-winders.ts';

const SLICE_DEG = 3;
const rad = (d: number) => (d * Math.PI) / 180;

/** Výseč stupně mezi úhly a0 a a1 (rad od první hrany ramene) – stupnice v z, podhled podle úhlu. */
function slice(
  c: Vec2,
  ui: Vec2,
  uo: Vec2,
  a0: number,
  a1: number,
  top: number,
  soffit: (a: number) => number,
) {
  const at = (u: Vec2, a: number) => rotate(add(c, u), c, a);
  const [i0, o0, o1, i1] = [at(ui, a0), at(uo, a0), at(uo, a1), at(ui, a1)];
  const z0 = soffit(a0);
  const z1 = soffit(a1);
  const v = (p: Vec2, z: number): Vec3 => ({ x: p.x, y: p.y, z });
  const bottom: Vec3[][] = [
    [v(i0, z0), v(o0, z0), v(o1, z1)],
    [v(i0, z0), v(o1, z1), v(i1, z1)],
  ];
  const ring = [i0, o0, o1, i1];
  const zs = [z0, z0, z1, z1];
  const sides = ring.map((p, k) => {
    const q = ring[(k + 1) % 4] as Vec2;
    return [v(p, zs[k] as number), v(q, zs[(k + 1) % 4] as number), v(q, top), v(p, top)];
  });
  return dropFlat(outward([...bottom, ring.map((p) => v(p, top)), ...sides]));
}

/** Monolitické rameno po oblouku: výseče stupňů se šroubovým podhledem. */
export function arcMonolith(g: StairGeometry, run: StairRun, o: MonoOpts = {}): StairSolid[] {
  const a = run.arc;
  if (!a) return [];
  const { rise: h } = run;
  const b = Math.max(1, run.going);
  // Tloušťka desky kolmo ke sklonu na výstupní čáře.
  const slab = o.slab ?? g.type.slabThickness;
  const drop = o.drop ?? 0;
  const T = slab / Math.cos(Math.atan2(h, b));
  const floor = o.floor ?? (run.index === 0 ? g.bottom : run.zStart - slab);
  const step = rad(a.step);
  const [l0, r0] = run.edges[0] as readonly [Vec2, Vec2];
  const [pi, po] = a.sweep > 0 ? [l0, r0] : [r0, l0];
  const [ui, uo] = [sub(pi, a.center), sub(po, a.center)];
  const treads = g.layout.treads.filter((t) => t.run === run.index);
  // Čára kořenů: u přední hrany stupnice nižšího stupně, u zadní vlastní (tloušťka od kořenů, Rozhodl Code 98).
  const root = (i: number) => treadTop(g, run, i) - drop;
  const slices = (a0: number, span: number, top: number, soffit: (ang: number) => number, key: string) => {
    const n = Math.max(1, Math.ceil(Math.abs(span) / rad(SLICE_DEG) - 1e-6));
    return Array.from({ length: n }, (_, j) => ({
      faces: slice(a.center, ui, uo, a0 + (j / n) * span, a0 + ((j + 1) / n) * span, top, soffit),
      key,
    }));
  };
  const out = treads.flatMap((t, i) => {
    const top = t.z - drop;
    const line = (ang: number) => root(i) + ((ang - i * step) / step) * (top - root(i)) - T;
    const soffit = (ang: number) => Math.min(top - 10, Math.max(floor, line(ang)));
    return slices(i * step, step, top, soffit, `run:${run.index + 1}:${o.part ?? 'tread'}:${i + 1}`);
  });
  const landing = o.landing === null || !out.length ? undefined : endLanding(g.layout.landings, run);
  if (!landing) return out;
  // Klín pod podestou: do zbytku vlastní zóny šroubový, do navazující podesty rovinný (solids-knee.ts).
  const zl = run.zEnd - (o.landing ?? slab);
  const s0 = root(treads.length) - T;
  const end = treads.length * step;
  const rest = arcRest(run, landing);
  if (rest) {
    const span = Math.min(rest, ((zl - s0) / h) * Math.abs(step)) * Math.sign(step);
    if (Math.abs(span) < 1e-3 || zl <= s0) return out;
    const soffit = (ang: number) => Math.min(zl, s0 + ((ang - end) / step) * h);
    return [...out, ...slices(end, span, zl, soffit, kneeKey(run, o))];
  }
  const knee = planeKnee(run, landing, s0, zl);
  return knee ? [...out, { faces: knee, key: kneeKey(run, o) }] : out;
}
