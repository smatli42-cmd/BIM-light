// 3D tělesa ramene se zabíhavými stupni (S4a). Kosý stupeň u vnitřního rohu lomu není konvexní – rozloží se
// na konvexní části (řez a 3D pracují s konvexními tělesy). Monolit: podhled souvislý od hrany k hraně stupně
// (solids-soffit.ts, tloušťka desky kolmo ke sklonu), u nástupu oříznutý podlahou. Skládané konstrukce:
// nášlapy a podstupnice po obrysu stupňů, schodnice jako desky po okraji / ose ramene s horní hranou po
// stupních (zubová schodnice se na zabíhavém rameni kreslí rovná – Rozhodl Code).
import { dot, leftNormal, mul, norm, sub, add, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { convexParts, lineHits, subPolyline } from './polyline.ts';
import { p3, prism } from './prism.ts';
import { treadTop } from './run-steps.ts';
import { endLanding, planeKnee } from './solids-knee.ts';
import { treadBodies, treadSoffit } from './solids-soffit.ts';
import type { StairSolid } from './solids.ts';

const treadsOf = (g: StairGeometry, run: StairRun) => g.layout.treads.filter((t) => t.run === run.index);

const body = (part: readonly Vec2[], z0: (p: Vec2) => number, z1: (p: Vec2) => number) =>
  prism(
    part.map((p) => p3(p, z0(p))),
    part.map((p) => p3(p, z1(p))),
  );

/** Volby monolitu pro díl skladby `body` (K4b): tloušťka, snížení o obklad stupnice, spodní mez, klíč. */
export interface MonoOpts {
  readonly slab?: number;
  readonly drop?: number;
  readonly floor?: number;
  readonly part?: string;
  /** Spodek desky podesty pod jejím horním lícem (klín na konci ramene); null = díl na podesty nepokračuje. */
  readonly landing?: number | null;
}

/** Monolitické rameno se zabíhavými stupni; tloušťka kolmo od kořenů stupňů (Rozhodl Code 98, 168, 170). */
export function winderMonolith(g: StairGeometry, run: StairRun, o: MonoOpts = {}): StairSolid[] {
  const slab = o.slab ?? g.type.slabThickness;
  const T = slab / Math.cos(Math.atan2(run.rise, run.going));
  const floor = o.floor ?? (run.index === 0 ? g.bottom : run.zStart - slab);
  // Čára kořenů: na hraně k leží stupnice nižšího stupně (výška z kostry, nález K1a-2).
  const root = (k: number) => treadTop(g, run, k) - (o.drop ?? 0);
  const out = treadsOf(g, run).flatMap((t, i) => {
    const top = root(i + 1);
    const pieces = treadSoffit(t.outline, run.edges[i], run.edges[i + 1], root(i) - T, top - T);
    return pieces
      .flatMap((x) => treadBodies(x, floor, top))
      .map((faces) => ({ faces, key: `run:${run.index + 1}:${o.part ?? 'tread'}:${i + 1}` }));
  });
  const landing = o.landing === null || !out.length ? undefined : endLanding(g.layout.landings, run);
  const knee = landing && planeKnee(run, landing, root(run.treads) - T, run.zEnd - (o.landing ?? slab));
  return knee ? [...out, { faces: knee, key: kneeKey(run, o) }] : out;
}

/** Klíč klínu pod podestou (jako u rovného ramene). */
export const kneeKey = (run: StairRun, o: MonoOpts) =>
  `run:${run.index + 1}:${o.part ? `${o.part}:` : ''}landing${o.part ? ':1' : ''}`;

/** Skládané rameno se zabíhavými stupni (nášlapy, podstupnice, schodnice). */
export function winderAssembled(
  g: StairGeometry,
  run: StairRun,
  width: number,
  consts: AssembledConsts,
): StairSolid[] {
  const h = run.rise;
  const t = g.type.treads;
  const T = t.thickness > 0 ? t.thickness : consts.tread;
  const tmat = t.materialId ?? g.type.materialId;
  const floor = run.index === 0 ? g.bottom : run.zStart - consts.frame;
  const out: StairSolid[] = [];
  treadsOf(g, run).forEach((tr, i) => {
    const k = i + 1;
    const key = `run:${run.index + 1}`;
    for (const part of convexParts(tr.outline))
      out.push({
        faces: body(
          part,
          () => tr.z - T,
          () => tr.z,
        ),
        key: `${key}:tread:${k}`,
        materialId: tmat,
      });
    if (t.open) return;
    const [L, R] = run.edges[i] as readonly [Vec2, Vec2];
    const f = mul(leftNormal(norm(sub(R, L))), consts.riser);
    const ring = [L, R, add(R, f), add(L, f)];
    const z0 = Math.max(floor, i === 0 ? run.zStart : (treadsOf(g, run)[i - 1]?.z ?? tr.z - h));
    out.push({
      faces: body(
        ring,
        () => z0,
        () => tr.z - T,
      ),
      key: `${key}:riser:${k}`,
      materialId: tmat,
    });
  });
  return g.type.structure === 'cantilever'
    ? out
    : [...out, ...winderStringers(g, run, width, consts, T, floor)];
}

/** Schodnice zabíhavého ramene: boční po okrajích, nebo pod stupni (po ose / po stranách). */
function winderStringers(
  g: StairGeometry,
  run: StairRun,
  width: number,
  consts: AssembledConsts,
  T: number,
  floor: number,
): StairSolid[] {
  const out: StairSolid[] = [];
  const { rise: h, going: b } = run;
  const kind = g.type.structure;
  const s = g.type.stringers;
  const D = s.depth / Math.cos(Math.atan2(h, b));
  const smat = s.materialId ?? g.type.materialId;
  // Obecné okraje zóny (K1c): boční schodnice po okrajích z kostry, středová po středech hran stupňů;
  // horní hrana po výškách stupňů z kostry (nález K1a-2).
  const sideAt = s.inset + s.width / 2;
  const lines =
    kind === 'stringers' || s.layout === 'sides'
      ? [offsetPolyline(run.left, -sideAt), offsetPolyline(run.right, sideAt)]
      : [run.edges.map(([a, c]) => mul(add(a, c), 0.5))];
  const top =
    kind === 'stringers'
      ? (j: number) => treadTop(g, run, j + 1) + consts.above
      : (j: number) => treadTop(g, run, j) - T;
  lines.forEach((line, li) => {
    let n = 0;
    for (let j = 0; j < run.edges.length - 1; j++) {
      for (const seg of segPlates(run, line, top, j, s.width)) {
        // U nástupu může horní hrana vyjít pod podlahou (pod stupnicí prvního stupně) – ta část se vynechá.
        if (seg.ring.every((p) => seg.z(p) <= floor + 1)) continue;
        n++;
        out.push({
          faces: body(
            seg.ring,
            (p) => Math.max(floor, seg.z(p) - D),
            (p) => Math.max(floor + 1, seg.z(p)),
          ),
          key: `run:${run.index + 1}:stringer:${li + 1}:${n}`,
          materialId: smat,
        });
      }
    }
  });
  return out;
}

export interface AssembledConsts {
  readonly tread: number;
  readonly riser: number;
  readonly above: number;
  readonly frame: number;
}

/** Desky schodnice mezi hranami j a j + 1 (rozdělené ve vrcholech čáry); horní hrana lineárně po čáře. */
export function segPlates(
  run: StairRun,
  line: readonly Vec2[],
  top: (j: number) => number,
  j: number,
  w: number,
): { ring: Vec2[]; z: (p: Vec2) => number }[] {
  const at = (e: readonly [Vec2, Vec2]) => {
    const hits = lineHits(line, e[0], norm(sub(e[1], e[0])));
    return hits.sort((x, y) => Math.abs(x.t) - Math.abs(y.t))[0]?.s ?? 0;
  };
  const s0 = at(run.edges[j] as readonly [Vec2, Vec2]);
  const s1 = at(run.edges[j + 1] as readonly [Vec2, Vec2]);
  const pts = subPolyline(line, s0, s1);
  const zAt = (s: number) => top(j) + ((s - s0) / Math.max(1e-6, s1 - s0)) * (top(j + 1) - top(j));
  const out: { ring: Vec2[]; z: (p: Vec2) => number }[] = [];
  let acc = s0;
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1] as Vec2, pts[i] as Vec2];
    const l = Math.hypot(c.x - a.x, c.y - a.y);
    if (l < 1e-3) continue;
    const d = norm(sub(c, a));
    const n = mul(leftNormal(d), w / 2);
    const sa = acc;
    acc += l;
    out.push({ ring: [sub(a, n), sub(c, n), add(c, n), add(a, n)], z: (p) => zAt(sa + dot(sub(p, a), d)) });
  }
  return out;
}
