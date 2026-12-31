// Trám v řezu a pohledu (S4a): těleso trámu (geometry.ts) proříznuté svislou rovinou řezu = průřez (u, z)
// se šrafou materiálu – v příčném řezu krovu tak vznikne celá vazba ve skutečných výškách; část za rovinou
// do hloubky pohledu = obrys promítnutý na rovinu výkresu (pohledové hrany, zakrývání). Nic se neukládá.
import type { Vec3 } from '../covering/frame.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { sectionCross } from './draw.ts';
import { hasCrossMark, isTransverse, steelFill } from './csn.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { clipRect, planePolygon, rect, union } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, type CutPiece } from '../section/cut.ts';
import { toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { convexDepth } from '../section/surface-depth.ts';
import { beamPartSolids, beamSection, beamSolid, clippedPoints, hull2, type BeamSolid } from './geometry.ts';
import { isSteelProfile } from './profile.ts';
import type { Beam } from './types.ts';

const BIG = 1e7;
const EPS = 1e-6;

const depthOf = (f: SectionFrame, part: SectionPart) => (p: Vec3) => toFrame(f, p).d - part.d0;
const onDrawing = (f: SectionFrame, ps: readonly Vec3[]) =>
  hull2(ps.map((p) => ({ x: toFrame(f, p).u, y: p.z })));

/** Průřez trámu rovinou řezu (po úsecích zalomeného řezu). */
export function beamCut(model: Model, beam: Beam, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  const solids = beamPartSolids(model, beam);
  const s = solids[0] as BeamSolid;
  const { type } = beamSection(model, beam);
  const materialId = type?.materialId ?? '';
  const marked = hasCrossMark(type, model.materials[materialId]);
  return f.parts.flatMap((part) => {
    const d = depthOf(f, part);
    // Průřez profilu = sjednocení řezů jeho konvexních částí (jekl s dírou, I, U, L – beam/profile.ts).
    const polys = solids
      .map((x) =>
        onDrawing(
          f,
          clippedPoints(x, [d]).filter((p) => Math.abs(d(p)) < EPS),
        ),
      )
      .filter((p) => p.length >= 3);
    if (!polys.length) return [];
    const merged = polys.length === 1 ? planePolygon(polys[0] as Vec2[]) : union([], polys);
    const shapes = cropToRange(clipRect(merged, rect(part.u0, -BIG, part.u1, BIG)), range);
    if (!shapes.length) return [];
    const poly = polys.flat();
    const us = poly.map((p) => p.x);
    const zs = poly.map((p) => p.y);
    const [u0, u1, z0] = [Math.min(...us), Math.max(...us), Math.min(...zs)];
    return [
      {
        elementId: beam.id,
        materialId,
        core: true,
        crossCut: marked && isTransverse(s.frame.a, { x: f.look.x, y: f.look.y, z: 0 }),
        shapes,
        band: {
          path: { kind: 'line', start: { x: u0, y: z0 }, end: { x: u1, y: z0 } },
          sideA: 0,
          sideB: Math.max(...zs) - z0,
          extend: 0,
        },
      } satisfies CutPiece,
    ];
  });
}

/** Část trámu za rovinou řezu do hloubky pohledu promítnutá na výkres (jedna plocha na úsek řezu). */
export function beamProjection(
  model: Model,
  beam: Beam,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const s = beamSolid(model, beam);
  return f.parts.flatMap((part) => {
    const d = depthOf(f, part);
    const limits = Number.isFinite(f.depth) ? [d, (p: Vec3) => f.depth - d(p)] : [d];
    const pts = clippedPoints(s, limits);
    const poly = onDrawing(f, pts);
    if (poly.length < 3) return [];
    const shapes = cropToRange(clipRect(planePolygon(poly), rect(part.u0, -BIG, part.u1, BIG)), range);
    if (!shapes.length) return [];
    const depth = Math.max(0, Math.min(...pts.map(d)));
    return [{ elementId: beam.id, depth, shapes, at: convexDepth(f, part, s.faces, depth) }];
  });
}

/**
 * Úhlopříčky příčně řezaného dřevěného trámu a vyčernění ocelového profilu (ČSN 01 3420, beam/csn.ts) – jako
 * v půdorysu; položky kresby beam.cross a beam.steelFill (tovární hrubá a střední podrobnost).
 */
export function beamCutCrosses(
  model: Model,
  items: readonly {
    elementId: string;
    g: ResolvedEffect;
    gx?: ElementGraphics;
    pieces: readonly CutPiece[];
  }[],
): Primitive[] {
  return items.flatMap((it) => {
    const el = model.elements[it.elementId];
    if (el?.category !== 'beam' || !it.gx) return [];
    if (isSteelProfile(beamSection(model, el).type?.profile))
      return it.gx.item('beam.steelFill')
        ? it.pieces.flatMap((p) => p.shapes.flatMap((sh) => steelFill(sh, it.g.lineColor, it.elementId)))
        : [];
    const stroke = it.gx.item('beam.cross')?.stroke;
    if (!stroke) return [];
    return it.pieces.flatMap((p) =>
      !p.crossCut
        ? []
        : p.shapes.flatMap((sh) =>
            sectionCross(sh.outer).map(([a, b]): Primitive => ({
              kind: 'line',
              points: [a, b] as Vec2[],
              closed: false,
              stroke,
              source: { elementId: it.elementId, role: 'kříž průřezu' },
            })),
          ),
    );
  });
}
