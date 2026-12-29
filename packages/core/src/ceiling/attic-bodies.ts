// Desky podhledu v podkroví jako tělesa (P10): šikmina je síť ve sklonu střechy, kolínko svislý hranol u stěny bez jejích
// otvorů. Řez, pohled, 3D i IFC berou totéž.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { outwardMesh } from '../mesh/check.ts';
import { facesMesh } from '../mesh/crease.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import { zAt } from '../wall-roof/underside.ts';
import { findWall } from '../wall/queries.ts';
import { steep, type SlopePart } from './attic.ts';
import { atticShape, type Knee } from './attic-parts.ts';
import { ceilingThickness } from './library.ts';
import { edgesOf, lerp } from './segments.ts';
import type { CeilingSolved } from './solve.ts';
import type { CeilingType } from './types.ts';

/** Svislý obdélník kolínka po stěně: u od bodu `a` (mm), výšky nad ±0,000. */
export interface KneeBox {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Otvory stěny v kolínku. */
export function kneeHoles(m: Model, k: Knee): KneeBox[] {
  const wall = findWall(m, k.wallId);
  const l = dist(k.a, k.b);
  if (!wall) return [];
  const along = (p: Vec2) => ((p.x - k.a.x) * (k.b.x - k.a.x) + (p.y - k.a.y) * (k.b.y - k.a.y)) / l;
  return Object.values(m.openings).flatMap((o): KneeBox[] => {
    if (o.hostId !== wall.id) return [];
    const us = openingFootprint(m, o, wall, 0).map(along);
    const { bottom, top } = openingLevels(m, o, wall);
    const box = { u0: Math.max(0, Math.min(...us)), u1: Math.min(l, Math.max(...us)), z0: bottom, z1: top };
    return box.u1 - box.u0 > 1 && box.z0 < k.top - 1 ? [box] : [];
  });
}

/** Který otvor se z kolínka vyřízne; rozpočet malé nechává zakryté. */
export type KeepBox = (b: KneeBox) => boolean;

/** Desky kolínka bez otvorů stěny. */
export function kneeBoxes(m: Model, k: Knee, floor: number, keep: KeepBox = () => true): KneeBox[] {
  const holes = kneeHoles(m, k).filter(keep);
  const us = [0, dist(k.a, k.b), ...holes.flatMap((h) => [h.u0, h.u1])].sort((a, b) => a - b);
  return us.slice(1).flatMap((u1, i): KneeBox[] => {
    const u0 = us[i] as number;
    if (u1 - u0 < 1) return [];
    const here = holes.filter((h) => h.u0 < u1 - 0.5 && h.u1 > u0 + 0.5).sort((a, b) => a.z0 - b.z0);
    const out: KneeBox[] = [];
    let z = floor;
    for (const h of here) {
      if (h.z0 - z > 1) out.push({ u0, u1, z0: z, z1: h.z0 });
      z = Math.max(z, h.z1);
    }
    if (k.top - z > 1) out.push({ u0, u1, z0: z, z1: k.top });
    return out;
  });
}

export const boxArea = (b: KneeBox) => (b.u1 - b.u0) * (b.z1 - b.z0);
/** Plocha kolínka bez otvorů (mm²). */
export const kneeArea = (m: Model, k: Knee, floor: number, keep?: KeepBox): number =>
  kneeBoxes(m, k, floor, keep).reduce((a, b) => a + boxArea(b), 0);

/** Těleso desky podhledu v podkroví: síť šikminy, nebo hranol kolínka. */
export interface AtticBody {
  readonly levelId: Id;
  readonly type: CeilingType;
  readonly polygons: readonly PlanePolygon[];
  readonly z0: number;
  readonly z1: number;
  readonly mesh?: TriMesh;
  readonly part: 'slope' | 'knee';
  /** Vrstva skladby; null = celá tloušťka. */
  readonly layer: number | null;
}

/** Půdorys desek kolínka před lícem stěny (do místnosti). */
export function kneeStrip(k: Knee, u0: number, u1: number, from: number, to: number): Vec2[] {
  const l = dist(k.a, k.b);
  const n = { x: -(k.b.y - k.a.y) / l, y: (k.b.x - k.a.x) / l };
  const at = (u: number, v: number) => {
    const p = lerp(k.a, k.b, u / l);
    return { x: p.x + n.x * v, y: p.y + n.y * v };
  };
  return [at(u0, from), at(u1, from), at(u1, to), at(u0, to)];
}

/** Kus tloušťky desek od viditelného líce (mm) a jeho vrstva. */
interface Coat {
  readonly layer: number | null;
  readonly from: number;
  readonly to: number;
}
function coatsOf(t: CeilingType, split: boolean): Coat[] {
  if (!split) return [{ layer: null, from: 0, to: ceilingThickness(t) }];
  let z = 0;
  return t.layers.map((l, layer) => ({ layer, from: z, to: (z += l.thickness) }));
}

function slopeMesh(p: SlopePart, q: PlanePolygon, coat: Coat): TriMesh {
  const at3 = (v: Vec2, by = coat.from): Vec3 => ({ ...v, z: zAt(p.plane, v) + by * steep(p.plane) });
  const up = (v: Vec2): Vec3 => at3(v, coat.to);
  const rings = [q.outer, ...q.holes];
  const flat = rings.flat();
  const faces: Vec3[][] = triangulateShape(q.outer, q.holes).flatMap((t) => {
    const [a, b, c] = t.map((i) => flat[i] as Vec2) as [Vec2, Vec2, Vec2];
    return [
      [at3(a), at3(b), at3(c)],
      [up(a), up(c), up(b)],
    ];
  });
  for (const ring of rings) for (const [a, b] of edgesOf(ring)) faces.push([at3(b), at3(a), up(a), up(b)]);
  return outwardMesh(facesMesh(faces));
}

/** Desky šikmin a kolínek; `split` = každá vrstva skladby zvlášť. Výřezy zařízení v šikmině se nedělají. */
export function atticBodies(m: Model, s: CeilingSolved, split = false): AtticBody[] {
  const slopes = s.slopes.flatMap((p) =>
    p.polygons.flatMap((q) =>
      coatsOf(p.type, split).map((coat): AtticBody => {
        const mesh = slopeMesh(p, q, coat);
        const zs = mesh.points.map((v) => v.z);
        const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
        return {
          ...{ part: 'slope', layer: coat.layer, levelId: p.levelId, type: p.type },
          ...{ polygons: [], z0, z1, mesh },
        };
      }),
    ),
  );
  const knees = atticShape(m, s).knees.filter((k) => !k.front);
  return [
    ...slopes,
    ...knees.flatMap((k) =>
      kneeBoxes(m, k, s.floor).flatMap(({ u0, u1, z0, z1 }) =>
        coatsOf(k.type, split).map(({ layer, from, to }): AtticBody => {
          // Viditelná je krajní vrstva od stěny.
          const deep = ceilingThickness(k.type);
          return {
            ...{ part: 'knee', layer, levelId: s.levels[0]?.id ?? '', type: k.type, z0, z1 },
            polygons: planePolygon(kneeStrip(k, u0, u1, deep - to, deep - from)),
          };
        }),
      ),
    ),
  ];
}
