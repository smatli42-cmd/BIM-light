// Konvexní tělesa v řezu a pohledu (schodiště, zábradlí): průřez svislou rovinou řezu (po úsecích zalomeného
// řezu, sjednocený, se šrafou materiálu) a pohledové plochy za rovinou do hloubky pohledu (plocha na těleso
// a úsek, zakrývání podle hloubky). Stejně jako trám (beam/section.ts).
import type { Vec3 } from '../covering/frame.ts';
import { clipRect, planePolygon, rect, union, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { hull2 } from '../beam/geometry.ts';
import { clipPoly } from '../beam/vec3.ts';
import { cropToRange, type CutPiece } from './cut.ts';
import { toFrame, type SectionFrame, type SectionPart } from './frame.ts';
import type { Projected } from './projection.ts';
import { frontFace, innerEdges, type PieceFace } from './smooth-seams.ts';
import { convexDepth } from './surface-depth.ts';
import type { SectionRange } from './types.ts';

const BIG = 1e7;
const EPS = 1e-6;

/** Konvexní těleso: stěny (vrcholy, normála ven). */
export interface ConvexSolid {
  readonly faces: readonly (readonly Vec3[])[];
}

const depthOf = (f: SectionFrame, part: SectionPart) => (p: Vec3) => toFrame(f, p).d - part.d0;
const onDrawing = (f: SectionFrame, ps: readonly Vec3[]): Vec2[] =>
  hull2(ps.map((p) => ({ x: toFrame(f, p).u, y: p.z })));
const clipped = (s: ConvexSolid, fns: readonly ((p: Vec3) => number)[]): Vec3[] =>
  s.faces.flatMap((face) =>
    fns.reduce<Vec3[]>((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), [...face]),
  );

/**
 * Průřez těles rovinou řezu jako jeden kus na úsek řezu (jeden materiál); `extra` = plochy řezu dalších těles
 * téhož materiálu (sítě – mesh-section.ts), které se s nimi sjednotí.
 */
export function convexCut(
  elementId: string,
  materialId: string,
  solids: readonly ConvexSolid[],
  f: SectionFrame,
  range: SectionRange | null,
  extra?: (part: SectionPart) => readonly PlanePolygon[],
): CutPiece[] {
  return f.parts.flatMap((part) => {
    const d = depthOf(f, part);
    const more = extra?.(part) ?? [];
    const polys = solids
      .map((x) =>
        onDrawing(
          f,
          clipped(x, [d]).filter((p) => Math.abs(d(p)) < EPS),
        ),
      )
      .filter((p) => p.length >= 3);
    if (!polys.length && !more.length) return [];
    const convex: PlanePolygon[] = polys.length === 1 ? planePolygon(polys[0] as Vec2[]) : union([], polys);
    const merged = more.length ? more.reduce((a, p) => unionAll(a, [p]), convex) : convex;
    const shapes = cropToRange(clipRect(merged, rect(part.u0, -BIG, part.u1, BIG)), range);
    if (!shapes.length) return [];
    const pts = [...polys, ...more.map((p) => p.outer)].flat();
    const zs = pts.map((p) => p.y);
    const us = pts.map((p) => p.x);
    const z0 = Math.min(...zs);
    return [
      {
        elementId,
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

/** Meze úseku řezu a výškového rozsahu jako lineární funkce bodu (uvnitř ≥ 0). */
const drawnLimits = (f: SectionFrame, part: SectionPart, range: SectionRange | null) => [
  (p: Vec3) => toFrame(f, p).u - part.u0,
  (p: Vec3) => part.u1 - toFrame(f, p).u,
  ...(range ? [(p: Vec3) => p.z - range.bottom, (p: Vec3) => range.top - p.z] : []),
];

/** Kus složeného tělesa; `outline` = kreslí se jen jeho obrys (prut zábradlí), ne hrany uvnitř něj. */
export type PieceLook = Omit<PieceFace, 'at' | 'inner'> & { readonly outline?: boolean };

/**
 * Tělesa za rovinou řezu do hloubky pohledu promítnutá na výkres (plocha na těleso a úsek). `piece` = kusy
 * tvoří jedno těleso: plynulé hrany mezi kusy téhož materiálu se nekreslí (smooth-seams.ts).
 */
export function convexProjection<S extends ConvexSolid>(
  elementId: string,
  solids: readonly S[],
  f: SectionFrame,
  range: SectionRange | null,
  piece?: (solid: S) => PieceLook,
): Projected[] {
  return solids.flatMap((solid) =>
    f.parts.flatMap((part) => {
      const d = depthOf(f, part);
      const limits = Number.isFinite(f.depth) ? [d, (p: Vec3) => f.depth - d(p)] : [d];
      const pts = clipped(solid, limits);
      const poly = onDrawing(f, pts);
      if (poly.length < 3) return [];
      const shapes = cropToRange(clipRect(planePolygon(poly), rect(part.u0, -BIG, part.u1, BIG)), range);
      if (!shapes.length) return [];
      const depth = Math.max(0, Math.min(...pts.map(d)));
      const { outline = false, ...look } = piece?.(solid) ?? { material: '' };
      const face = piece && {
        ...look,
        at: frontFace(f, part, solid.faces, range),
        inner: outline ? [] : innerEdges(f, solid.faces, [...limits, ...drawnLimits(f, part, range)]),
      };
      const at = convexDepth(f, part, solid.faces, depth);
      return [{ elementId, depth, shapes, at, ...(face && { face }) }];
    }),
  );
}
