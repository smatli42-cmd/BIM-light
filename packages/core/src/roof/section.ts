// Střecha v řezu a pohledu (rozhodnutí 19, S1): tělesa vrstev (solids.ts) proříznutá svislou rovinou řezu
// = plochy (u, z) po vrstvách se šrafou materiálu; roviny za řezem do hloubky pohledu = horní líc promítnutý
// na rovinu výkresu (pohledové hrany, zakrývání). Jen výpočet, nic se neukládá.
import { joinPieces } from '../covering/join-pieces.ts';
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { CutPiece } from '../section/cut.ts';
import { cropToRange } from '../section/cut.ts';
import { atFrame, toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { bodyDepth, type DepthPoint } from '../section/body-depth.ts';
import { planeDepth } from '../section/surface-depth.ts';
import { liningHoles } from './cheek-strips.ts';
import { planeZ, roofGeometry, type RoofGeometry } from './planes.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import { roofSolidsCut, solidTriangles, type RoofSolid } from './solids.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { roofEdgeSolids } from '../roof-edge/profiles.ts';
import { eaveEdges } from './eave-view.ts';
import { solidsSilhouette } from './projection.ts';
import { triangulate } from './triangulate.ts';
import type { Roof } from './types.ts';

const BIG = 1e7;
const key = (p: Vec2) => `${p.x.toFixed(3)}|${p.y.toFixed(3)}`;
const less = (a: Vec3, b: Vec3) => a.x < b.x || (a.x === b.x && (a.y < b.y || (a.y === b.y && a.z < b.z)));

/** Úsečky průniku trojúhelníků s rovinou d = d0 v souřadnicích výkresu (u, z). */
function sliceSegments(f: SectionFrame, tris: readonly [Vec3, Vec3, Vec3][], d0: number): [Vec2, Vec2][] {
  const s = (p: Vec3) => toFrame(f, p).d - d0;
  const hit = (a: Vec3, b: Vec3): Vec2 | null => {
    const [p, q] = less(a, b) ? [a, b] : [b, a];
    const sp = s(p);
    const sq = s(q);
    if (sp > 0 === sq > 0) return null;
    const t = sp / (sp - sq);
    const x = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    return { x: toFrame(f, x).u, y: p.z + (q.z - p.z) * t };
  };
  return tris.flatMap(([a, b, c]) => {
    const pts = [hit(a, b), hit(b, c), hit(c, a)].filter((x): x is Vec2 => !!x);
    return pts.length === 2 ? [[pts[0], pts[1]] as [Vec2, Vec2]] : [];
  });
}

/** Spojí úsečky do uzavřených smyček podle shodných konců. */
function chain(segs: readonly [Vec2, Vec2][]): Vec2[][] {
  const by = new Map<string, number[]>();
  segs.forEach(([a, b], i) => {
    for (const p of [a, b]) by.set(key(p), [...(by.get(key(p)) ?? []), i]);
  });
  const used = new Set<number>();
  const loops: Vec2[][] = [];
  segs.forEach(([a0, b0], i) => {
    if (used.has(i)) return;
    used.add(i);
    const loop = [a0];
    let cur = b0;
    for (let g = 0; g < segs.length && key(cur) !== key(a0); g++) {
      loop.push(cur);
      const next = (by.get(key(cur)) ?? []).find((j) => !used.has(j));
      if (next === undefined) break;
      used.add(next);
      const [a, b] = segs[next] as [Vec2, Vec2];
      cur = key(a) === key(cur) ? b : a;
    }
    if (loop.length >= 3) loops.push(loop);
  });
  return loops;
}

type Band = CutPiece['band'];

/** Pás šrafy vrstvy: rovnoběžně s rovinou střechy, tloušťka vrstvy kolmo. */
function layerBand(
  geo: RoofGeometry,
  D: readonly number[],
  s: RoofSolid,
  shapes: readonly PlanePolygon[],
  at: (u: number) => Vec2,
): Band {
  const plane = geo.planes.find((p) => p.edge === s.plane);
  const us = shapes.flatMap((p) => p.outer.map((q) => q.x));
  const [u0, u1] = [Math.min(...us), Math.max(...us)];
  const sec = plane ? 1 / plane.normal.z : 1;
  // Podbití (roof-overhang/soffit.ts) nese vlastní odsazení, vrstvy skladby je mají z D.
  const [da, db] = 'offsets' in s ? (s.offsets as [number, number]) : [D[s.layer] ?? 0, D[s.layer + 1] ?? 0];
  const zAt = (u: number) => planeZ(geo, s.plane, at(u)) + da * sec;
  const [z0, z1] = [zAt(u0), zAt(u1)];
  const cos = (u1 - u0) / (Math.hypot(u1 - u0, z1 - z0) || 1);
  return {
    path: { kind: 'line', start: { x: u0, y: z0 }, end: { x: u1, y: z1 } },
    sideA: 0,
    sideB: (db - da) * sec * cos,
    extend: 0,
  };
}

/** Pás šrafy profilu po hraně (prkno, žlab; roof-edge/profiles.ts): vodorovně přes celý průřez. */
function profileBand(shapes: readonly PlanePolygon[]): Band {
  const pts = shapes.flatMap((p) => p.outer);
  const [u0, u1] = [Math.min(...pts.map((q) => q.x)), Math.max(...pts.map((q) => q.x))];
  const [z0, z1] = [Math.min(...pts.map((q) => q.y)), Math.max(...pts.map((q) => q.y))];
  return {
    path: { kind: 'line', start: { x: u0, y: z0 }, end: { x: u1, y: z0 } },
    sideA: 0,
    sideB: z1 - z0,
    extend: 0,
  };
}

/** Díl střechy v řezu: vrstva skladby, krokev vrstvy v přesahu, nebo doplněk (podbití −1, prkno −2, žlab −3). */
const partOf = (s: RoofSolid): Pick<CutPiece, 'layer' | 'part'> => {
  if (s.layer >= 0) return s.rafter ? { layer: s.layer, part: 'rafter' } : { layer: s.layer };
  return { part: s.layer === -2 ? 'fascia' : s.layer === -3 ? 'gutter' : 'soffit' };
};

/** Řezané vrstvy střechy (stejné jako CutPiece stěn a desek: materiál, plochy, pás pro šrafu). */
export function roofCut(model: Model, roof: Roof, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  const geo = roofGeometry(model, roof);
  const layers = roofLayers(model, roof);
  const D = roofLayerOffsets(layers);
  // Kusy jedné vrstvy jedné roviny (otvor ve střeše rozdělí těleso) se v řezu sjednotí; krokve v přesahu
  // (roof-overhang/rafters.ts) zvlášť – mezi izolací a dřevem je čára konce izolace.
  const groups = new Map<string, RoofSolid[]>();
  const edges = roofEdgeSolids(model, roof, geo);
  for (const s of [...roofSolidsCut(model, roof, geo), ...roofSoffits(model, roof, geo), ...edges]) {
    const k = `${s.plane}/${s.layer}/${s.rafter ? 'r' : ''}${'back' in s ? 'b' : ''}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.values()].flatMap((pieces) => {
    const s = pieces[0] as RoofSolid;
    const plane = geo.planes.find((p) => p.edge === s.plane);
    return f.parts.flatMap((part) => {
      const all = joinPieces(
        pieces.flatMap((x) => chain(sliceSegments(f, solidTriangles(x), part.d0 + 1e-3))),
      );
      const shapes = cropToRange(clipRect(all, rect(part.u0, -BIG, part.u1, BIG)), range);
      if (!shapes.length || !plane) return [];
      const band =
        'profile' in s || 'flat' in s || 'back' in s
          ? profileBand(shapes)
          : layerBand(geo, D, s, shapes, (u) => atFrame(f, u, part.d0));
      return [
        {
          elementId: roof.id,
          materialId: s.materialId,
          core: s.core,
          // Podbití, okapní prkno a žlab (roof-overhang, roof-edge) nejsou vrstvy skladby = povrch.
          fn: s.core ? 'core' : (layers[s.layer]?.function ?? 'finish'),
          ...partOf(s),
          shapes,
          band,
        } satisfies CutPiece,
      ];
    });
  });
}

/** Sklon k pohledu (tangens), od kterého výška bodu určí hloubku roviny dost přesně i na jejím čele. */
const STEEP = 0.15;

/** Čela těles proříznutých rovinou řezu (hloubka 0): co je za nimi uvnitř skladby, vidět není. */
function cutCaps(f: SectionFrame, part: SectionPart, solids: readonly RoofSolid[]): DepthPoint[][] {
  return solids.flatMap((s) =>
    chain(sliceSegments(f, solidTriangles(s), part.d0 + 1e-3)).flatMap((ring) =>
      triangulate(ring).map((t) => t.map((i) => ({ ...(ring[i] as Vec2), d: 0 }))),
    ),
  );
}

/**
 * Roviny střechy za řezem do hloubky pohledu: průmět těles vrstev roviny (i s otvory ve střeše) na rovinu
 * výkresu (pohledové hrany, zakrývání) – jedna plocha na rovinu; projection.ts.
 */
export function roofProjection(
  model: Model,
  roof: Roof,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const geo = roofGeometry(model, roof);
  const top = roofLayerOffsets(roofLayers(model, roof)).at(-1) ?? 0;
  const rest = [...roofSoffits(model, roof, geo), ...roofEdgeSolids(model, roof, geo)];
  const inside = [...roofSolidsCut(model, roof, geo, false), ...rest];
  // Hloubka přivrácené roviny je podle krytiny: obložení pod boční zdí vikýře by vyšlo před fasádou.
  const lined = liningHoles(model, roof.id).count > 0;
  const outside = lined ? [...roofSolidsCut(model, roof, geo, false, false), ...rest] : inside;
  return geo.planes.flatMap((p) => {
    return f.parts.flatMap((part) => {
      // Rovina přivrácená k pohledu má hloubku horního líce; skloněná napříč pohledem, skoro vodorovná nebo viděná
      // zevnitř až podle plošek svých těles (section/body-depth.ts).
      const steep = -(p.normal.x * f.look.x + p.normal.y * f.look.y) / p.normal.z > STEEP;
      const own = (steep ? outside : inside).filter((s) => s.plane === p.edge);
      const sil = solidsSilhouette(f, part, own);
      const shapes = sil ? cropToRange(sil.shapes, range) : [];
      if (!sil || !shapes.length) return [];
      const at = steep ? planeDepth(f, part, (q) => planeZ(geo, p.edge, q) + top / p.normal.z) : undefined;
      const where = at ? { at } : { body: bodyDepth([...sil.faces, ...cutCaps(f, part, own)]) };
      const marks = eaveEdges(model, roof, p.edge, f, part, range);
      return [{ elementId: roof.id, depth: sil.depth, shapes, plane: p.edge, marks, ...where }];
    });
  });
}
