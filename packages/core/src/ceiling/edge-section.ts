// Hrany podhledu v řezu (P4): desky čel a lišty se řežou jako skladba, LED pásek, kolejnice a profily jsou drobné kusy
// kreslené vlastní položkou kresby. Vše z týchž těles jako 3D a IFC.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { lineIntervals, type SectionFrame } from '../section/frame.ts';
import { meshCutAt } from '../section/mesh-section.ts';
import type { Section, SectionRange } from '../section/types.ts';
import { ceilingFaces, type CeilingFace } from './edge-bodies.ts';
import { boxOf } from './level-box.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import type { CeilingSolved } from './solve.ts';

const BIG = 1e7;

/** Průřez tělesa hrany rovinou řezu. */
export function sectionOf(x: CeilingFace, f: SectionFrame): PlanePolygon[] {
  if (!x.mesh)
    return lineIntervals(f, ringsOf(x.polygons)).map(([u0, u1]) => ({
      outer: rect(u0, x.z0, u1, x.z1),
      holes: [],
    }));
  const mesh = x.mesh;
  return f.parts.flatMap((part) => clipRect(meshCutAt([mesh], f, part), rect(part.u0, -BIG, part.u1, BIG)));
}

/** Řezané desky čel, kaslíků a lišt. */
export const cutEdges = (
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] =>
  ceilingFaces(m, s)
    .filter((x) => x.role === 'board' || x.role === 'moulding')
    .flatMap((x) =>
      sectionOf(x, f).flatMap((p): CutPiece[] => {
        const shapes = cropToRange([p], range);
        const b = boxOf(p.outer);
        const band = horizontal(b.x0, b.x1, b.y0, b.y1 - b.y0);
        const materialId = x.type.layers[0]?.materialId ?? '';
        return shapes.length
          ? [{ elementId: s.ceiling.id, materialId, core: false, shapes, band, layer: 0 }]
          : [];
      }),
    );

/** LED pásek, kolejnice a profily hran protnuté řezem. */
export function drawEdgeParts(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  const [led, metal] = [x.g.item('ceiling.led')?.stroke, x.g.item('ceiling.metal')?.stroke];
  if (!led && !metal) return [];
  return ceilingFaces(m, x.s).flatMap((q): Primitive[] => {
    const stroke =
      q.role === 'led' ? led && { ...led, lineType: 'solid' as const } : q.role === 'metal' ? metal : null;
    if (!stroke) return [];
    const source = {
      elementId: x.s.ceiling.id,
      role: q.role === 'led' ? 'LED pásek' : 'profil hrany podhledu',
    };
    return cropToRange(sectionOf(q, f), s.range).flatMap((p): Primitive[] => [
      ...(q.role === 'led'
        ? [{ kind: 'fill' as const, polygon: p.outer, color: stroke.color, transparency: 0, source }]
        : []),
      { kind: 'line', points: p.outer, closed: true, stroke, source },
    ]);
  });
}
