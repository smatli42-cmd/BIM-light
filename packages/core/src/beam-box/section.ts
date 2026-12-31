// Kaslík v řezu: obložení po vrstvách a izolace kolem trámu z těles (bodies.ts), za rovinou jeho plný obrys.
import { clipRect, difference, rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { snapRing } from '../footing/rings.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { meshCutAt, meshProjection } from '../section/mesh-section.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { boxBodies, boxShell } from './bodies.ts';
import type { BoxSolved } from './solve.ts';

const BIG = 1e7;

function shapesAt(b: BoxSolved, meshes: Parameters<typeof meshCutAt>[0], f: SectionFrame): PlanePolygon[] {
  const cut = f.parts.flatMap((p) => clipRect(meshCutAt(meshes, f, p), rect(p.u0, -BIG, p.u1, BIG)));
  return cut.length > 1 ? unionRings(cut.map((p) => snapRing(p.outer))) : cut;
}

export function boxCut(m: Model, b: BoxSolved, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  const bodies = boxBodies(m, b);
  return [...new Set(bodies.map((x) => x.layer))].flatMap((layer) => {
    const own = bodies.filter((x) => x.layer === layer);
    const { materialId, fill } = own[0] as (typeof own)[number];
    const shapes = shapesAt(
      b,
      own.map((x) => x.mesh),
      f,
    );
    return shapes.flatMap((shape): CutPiece[] => {
      const inside = cropToRange([shape], range);
      if (!inside.length) return [];
      const [us, zs] = [shape.outer.map((p) => p.x), shape.outer.map((p) => p.y)];
      const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
      return [
        {
          ...{ elementId: b.box.id, materialId, core: false, fn: fill ? 'insulation' : 'finish', layer },
          shapes: inside,
          band: horizontal(Math.min(...us), Math.max(...us), z0, z1 - z0),
        },
      ];
    });
  });
}

/** Kaslík za rovinou řezu do hloubky pohledu; co rovina protíná, je nakreslené řezem. */
export function boxProjection(
  m: Model,
  b: BoxSolved,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const holes = boxCut(m, b, f, range).flatMap((p) => p.shapes.map((s) => s.outer));
  return boxShell(b)
    .flatMap((mesh) => meshProjection(b.box.id, mesh, f, range))
    .flatMap((p) => {
      const shapes = holes.length ? difference(p.shapes, holes) : p.shapes;
      return shapes.length ? [{ ...p, shapes }] : [];
    });
}
