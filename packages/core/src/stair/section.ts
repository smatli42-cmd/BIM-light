// Schodiště v řezu a pohledu (katalog-schodiste 26): tělesa stupňů a podest (solids.ts) proříznutá svislou
// rovinou řezu = průřez ramene (zuby stupňů + deska) se šrafou materiálu konstrukce; část za rovinou do hloubky
// pohledu = pohledové plochy po tělesech (hrany stupňů, zakrývání). Stejně jako trám (beam/section.ts).
import type { Vec3 } from '../covering/frame.ts';
import { clipRect, planePolygon, rect, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { hull2 } from '../beam/geometry.ts';
import { clipPoly } from '../beam/vec3.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, type CutPiece } from '../section/cut.ts';
import { toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import { convexDepth } from '../section/surface-depth.ts';
import type { SectionRange } from '../section/types.ts';
import { stairGeometry } from './geometry.ts';
import { stairSolids, type StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

const BIG = 1e7;
const EPS = 1e-6;

const depthOf = (f: SectionFrame, part: SectionPart) => (p: Vec3) => toFrame(f, p).d - part.d0;
const onDrawing = (f: SectionFrame, ps: readonly Vec3[]): Vec2[] =>
  hull2(ps.map((p) => ({ x: toFrame(f, p).u, y: p.z })));
const clipped = (s: StairSolid, fns: readonly ((p: Vec3) => number)[]): Vec3[] =>
  s.faces.flatMap((face) =>
    fns.reduce<Vec3[]>((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), [...face]),
  );

function solidsOf(model: Model, s: Stair): StairSolid[] {
  const g = stairGeometry(model, s);
  return typeof g === 'string' ? [] : stairSolids(g, s.width);
}

/** Průřez schodiště rovinou řezu (po úsecích zalomeného řezu). */
export function stairCut(model: Model, s: Stair, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  const solids = solidsOf(model, s);
  const materialId = model.stairTypes?.[s.typeId]?.materialId ?? '';
  return f.parts.flatMap((part) => {
    const d = depthOf(f, part);
    const polys = solids
      .map((x) =>
        onDrawing(
          f,
          clipped(x, [d]).filter((p) => Math.abs(d(p)) < EPS),
        ),
      )
      .filter((p) => p.length >= 3);
    if (!polys.length) return [];
    const merged: PlanePolygon[] = polys.length === 1 ? planePolygon(polys[0] as Vec2[]) : union([], polys);
    const shapes = cropToRange(clipRect(merged, rect(part.u0, -BIG, part.u1, BIG)), range);
    if (!shapes.length) return [];
    const zs = polys.flat().map((p) => p.y);
    const us = polys.flat().map((p) => p.x);
    const z0 = Math.min(...zs);
    return [
      {
        elementId: s.id,
        materialId,
        core: true,
        shapes,
        band: {
          path: { kind: 'line', start: { x: Math.min(...us), y: z0 }, end: { x: Math.max(...us), y: z0 } },
          sideA: 0,
          sideB: Math.max(...zs) - z0,
          extend: 0,
        },
      } satisfies CutPiece,
    ];
  });
}

/** Stupně a podesty za rovinou řezu do hloubky pohledu promítnuté na výkres (plocha na těleso a úsek). */
export function stairProjection(
  model: Model,
  s: Stair,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  return solidsOf(model, s).flatMap((solid) =>
    f.parts.flatMap((part) => {
      const d = depthOf(f, part);
      const limits = Number.isFinite(f.depth) ? [d, (p: Vec3) => f.depth - d(p)] : [d];
      const pts = clipped(solid, limits);
      const poly = onDrawing(f, pts);
      if (poly.length < 3) return [];
      const shapes = cropToRange(clipRect(planePolygon(poly), rect(part.u0, -BIG, part.u1, BIG)), range);
      if (!shapes.length) return [];
      const depth = Math.max(0, Math.min(...pts.map(d)));
      return [{ elementId: s.id, depth, shapes, at: convexDepth(f, part, solid.faces, depth) }];
    }),
  );
}
