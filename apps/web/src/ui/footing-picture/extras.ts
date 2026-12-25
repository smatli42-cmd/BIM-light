// Izolace základu a zemnicí pásek v příčném řezu typu (docs/maketa-zaklady.md, E1 a R1).
import { vec, type FootingSample, type TypeCutPart, type Vec2 } from '@bim-light/core';
import { f1, keyed } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { layerShape, type Ink } from '../layer-picture/layer-shape.ts';
import type { Mapper } from '../window-picture/base.ts';
import { coverKey, EARTH } from './keys.ts';

/** Zkosený bok vlevo: od horní hrany (x, výška) dolů k patě zkosení. */
export interface CoverSlope {
  readonly top: P2;
  readonly low: P2;
}

/** Na čem vrstva mezi `x0` a `x1` stojí: horní líc pasu a za jeho hranou zkosení (jako řez v projektu). */
function footLine(x0: number, x1: number, z: number, slope: CoverSlope | null): Vec2[] {
  if (!slope || x0 >= slope.top[0]) return [vec(x0, z), vec(x1, z)];
  const { top, low } = slope;
  const at = (x: number) =>
    vec(x, x >= top[0] ? z : Math.max(low[1], z - ((top[0] - x) / (top[0] - low[0])) * (z - low[1])));
  return [at(x0), ...(x1 > top[0] ? [vec(top[0], z)] : []), at(x1)];
}

/** Vrstvy izolace na vnější straně nosné vrstvy (vlevo) mezi pasem a spodkem stěny. */
export function coverShapes(
  ink: Ink,
  s: FootingSample,
  map: Mapper,
  at: { readonly face: number; readonly z: P2; readonly slope: CoverSlope | null },
): string {
  let x = at.face;
  const [z0, z1] = at.z;
  if (z1 <= z0) return '';
  return (s.type.cover ?? [])
    .map((l, i) => {
      const x0 = x - l.thickness;
      const outer = [...footLine(x0, x, z0, at.slope), vec(x, z1), vec(x0, z1)];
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
