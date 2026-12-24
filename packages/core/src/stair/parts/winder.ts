// Díly skladby na obecném rameni – zabíhavé stupně a rameno po oblouku (K4b, fronta K2-2; navrh-schodiste-ai-2
// 2.8: plochy dvojí křivosti po ploškách). Těleso = monolit z kostry (po oblouku šroubový podhled) snížený
// o obklad stupnice; stupnice a podstupnice po obrysech stupňů; schodnice jako desky po úsecích čáry (boční po
// okrajích, pod stupni v poměrné poloze mezi okraji); vřeteno ve středu oblouku (member.ts). Tvar zakončení
// a přesah stupnice se na obecném rameni nepoužijí – dole jen nosná úroveň (Rozhodl Code 134).
import { add, leftNormal, mul, norm, sub, type Vec2 } from '../../geometry/index.ts';
import { offsetRim } from '../../railing/offset.ts';
import { arcPolyline } from '../arc-zone.ts';
import type { StairGeometry } from '../geometry.ts';
import type { StairRun } from '../layout.ts';
import { convexParts } from '../polyline.ts';
import { p3, prism } from '../prism.ts';
import { treadTop } from '../run-steps.ts';
import { arcMonolith } from '../solids-arc.ts';
import { endLanding } from '../solids-knee.ts';
import { segPlates, winderMonolith } from '../solids-winders.ts';
import type { StairSolid } from '../solids.ts';
import { bearingLevel } from './ends.ts';
import { stringerLats } from './frame.ts';
import { memberRun } from './member.ts';
import { onFlight, partsOfKind, type StairPart, type StairStringerPart } from './types.ts';

type Mat = (p: StairPart) => string | null;

const treadsOf = (g: StairGeometry, run: StairRun) => g.layout.treads.filter((t) => t.run === run.index);

const slab = (ring: readonly Vec2[], z0: number, z1: number) =>
  prism(
    ring.map((p) => p3(p, z0)),
    ring.map((p) => p3(p, z1)),
  );

/** Čáry pásů schodnice: boční po okrajích (dovnitř o odsazení), pod stupni v poměrné poloze mezi okraji. */
function stringerLines(run: StairRun, s: StairStringerPart): Vec2[][] {
  if (s.position === 'side') {
    const at = s.offset + s.width / 2;
    return [
      ...(s.sides !== 'right' ? [offsetRim(run.left, 'left', at).flat()] : []),
      ...(s.sides !== 'left' ? [offsetRim(run.right, 'right', at).flat()] : []),
    ];
  }
  return stringerLats(s, run.width).map((lat) => {
    const f = (lat + run.width / 2) / Math.max(1, run.width);
    const a = run.arc;
    const [L, R] = run.edges[0] as readonly [Vec2, Vec2];
    if (!a) return run.edges.map(([l, r]) => add(r, mul(sub(l, r), f)));
    return arcPolyline(a.center, add(R, mul(sub(L, R), f)), a.sweep);
  });
}

/** Schodnice po úsecích čáry (desky s horní hranou lineárně mezi hranami stupňů). */
function stringers(g: StairGeometry, run: StairRun, on: readonly StairPart[], T: number, mat: Mat) {
  const out: StairSolid[] = [];
  const slope = Math.cos(Math.atan2(run.rise, Math.max(1, run.going)));
  let n = 0;
  for (const s of partsOfKind(on, 'stringer')) {
    const D = s.depth / slope;
    const floor = run.index === 0 ? bearingLevel(g.bottom, s.foot, g.floors?.foot) : run.zStart - s.depth;
    const top =
      s.position === 'side'
        ? (j: number) => treadTop(g, run, j + 1) + s.above
        : (j: number) => treadTop(g, run, j) - T;
    for (const line of stringerLines(run, s)) {
      n++;
      let k = 0;
      for (let j = 0; j < run.edges.length - 1; j++)
        for (const seg of segPlates(run, line, top, j, s.width)) {
          if (seg.ring.every((p) => seg.z(p) <= floor + 1)) continue;
          out.push({
            faces: prism(
              seg.ring.map((p) => p3(p, Math.max(floor, seg.z(p) - D))),
              seg.ring.map((p) => p3(p, Math.max(floor + 1, seg.z(p)))),
            ),
            key: `run:${run.index + 1}:stringer:${n}:${++k}`,
            materialId: mat(s),
            partId: s.id,
          });
        }
    }
  }
  return out;
}

/** Obrys podstupnice na hraně stupně (u tělesa před hranou, jinak za ní). */
function riserRing([L, R]: readonly [Vec2, Vec2], thickness: number, hasBody: boolean): Vec2[] {
  const f = mul(leftNormal(norm(sub(R, L))), hasBody ? -thickness : thickness);
  return [L, R, add(R, f), add(L, f)];
}

/** Stupnice a podstupnice po obrysech stupňů; `under` = pochozí vrstva podesty nad poslední podstupnicí. */
function cladding(
  g: StairGeometry,
  run: StairRun,
  on: readonly StairPart[],
  hasBody: boolean,
  under: number,
  mat: Mat,
) {
  const tread = partsOfKind(on, 'tread')[0];
  const riser = partsOfKind(on, 'riser')[0];
  const T = tread?.thickness ?? 0;
  const key = `run:${run.index + 1}`;
  const out: StairSolid[] = [];
  treadsOf(g, run).forEach((t, i) => {
    const k = i + 1;
    if (tread)
      for (const part of convexParts(t.outline))
        out.push({
          faces: slab(part, t.z - T, t.z),
          key: `${key}:tread:${k}`,
          materialId: mat(tread),
          partId: tread.id,
        });
    if (!riser) return;
    const ring = riserRing(run.edges[i] as readonly [Vec2, Vec2], riser.thickness, hasBody);
    const z0 = treadTop(g, run, k - 1);
    if (t.z - T - z0 < 1) return;
    out.push({
      faces: slab(ring, z0, t.z - T),
      key: `${key}:riser:${k}`,
      materialId: mat(riser),
      partId: riser.id,
    });
  });
  const last = run.edges[run.treads];
  // Poslední podstupnice vede k podestě (pod její pochozí vrstvu) nebo podlaze nad (Rozhodl Code 99).
  const [z0, z1] = [treadTop(g, run, run.treads), run.zEnd - under];
  if (riser && last && run.risers > run.treads && z1 - z0 >= 1)
    out.push({
      faces: slab(riserRing(last, riser.thickness, hasBody), z0, z1),
      key: `${key}:riser:${run.treads + 1}`,
      materialId: mat(riser),
      partId: riser.id,
    });
  return out;
}

/** Všechna tělesa dílů skladby na rameni se zabíhavými stupni nebo po oblouku. */
export function winderParts(
  g: StairGeometry,
  run: StairRun,
  parts: readonly StairPart[],
  mat: Mat,
): StairSolid[] {
  const on = parts.filter((p) => onFlight(p, run.index));
  const T = partsOfKind(on, 'tread')[0]?.thickness ?? 0;
  const body = partsOfKind(on, 'body')[0];
  const out: StairSolid[] = [];
  // Deska podesty: pod její pochozí vrstvou (stupnice s `landings`), jako u rovného ramene (body-landing.ts).
  const tl = partsOfKind(parts, 'tread').find((t) => t.landings)?.thickness ?? 0;
  if (body) {
    const landing = body.landings ? tl + body.thickness : null;
    const floor =
      run.index === 0
        ? bearingLevel(g.bottom, body.foot, g.floors?.foot)
        : run.zStart - (landing ?? T + body.thickness);
    const o = { slab: body.thickness, drop: T, floor, part: 'body', landing };
    const solids = run.arc ? arcMonolith(g, run, o) : winderMonolith(g, run, o);
    out.push(...solids.map((x) => ({ ...x, materialId: mat(body), partId: body.id })));
  }
  out.push(...cladding(g, run, on, !!body, endLanding(g.layout.landings, run) ? tl : 0, mat));
  out.push(...stringers(g, run, on, T, mat));
  out.push(...memberRun(g, run, on, mat));
  return out;
}
