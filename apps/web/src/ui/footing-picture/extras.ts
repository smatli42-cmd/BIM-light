// Izolace základu a zemnicí pásek v příčném řezu typu (docs/maketa-zaklady.md, E1 a R1).
import { vec, type FootingSample, type TypeCutPart } from '@bim-light/core';
import { f1, keyed } from '../field-picture/drawing.ts';
import { layerShape, type Ink } from '../layer-picture/layer-shape.ts';
import type { Mapper } from '../window-picture/base.ts';
import { coverKey, EARTH } from './keys.ts';

/** Vrstvy izolace na vnější straně nosné vrstvy (vlevo) mezi pasem a spodkem stěny. */
export function coverShapes(
  ink: Ink,
  s: FootingSample,
  map: Mapper,
  at: { readonly face: number; readonly z: readonly [number, number] },
): string {
  let x = at.face;
  const [z0, z1] = at.z;
  if (z1 <= z0) return '';
  return (s.type.cover ?? [])
    .map((l, i) => {
      const x0 = x - l.thickness;
      const outer = [vec(x0, z0), vec(x, z0), vec(x, z1), vec(x0, z1)];
      const part: TypeCutPart = {
        ...{ layer: -1, materialId: l.materialId, fn: 'finish', shapes: [{ outer, holes: [] }] },
        band: {
          path: { kind: 'line', start: vec(x, z0), end: vec(x, z1) },
          sideA: 0,
          sideB: l.thickness,
          extend: 0,
        },
      };
      x = x0;
      return layerShape(ink, part, map, { k: coverKey(i) });
    })
    .join('');
}

/** Pásek postavený na výšku v ose pasu; úzký se kreslí aspoň 3 px, ať je vidět. */
export function earthShape(s: FootingSample, map: Mapper, x: number, sole: number): string {
  const e = s.type.earthStrip;
  if (!e) return '';
  const [x0, top] = map(x, sole + e.cover + e.width);
  const [, low] = map(x, sole + e.cover);
  const w = Math.max(3, map(x + e.thickness, 0)[0] - x0);
  return `<rect class="ft-zem"${keyed(EARTH)} x="${f1(x0 - w / 2)}" y="${f1(top)}" width="${f1(w)}" height="${f1(low - top)}"/>`;
}
