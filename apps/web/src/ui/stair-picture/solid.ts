// Schodiště ve 3D (docs/maketa-editor-typu-ostatni.md 2.6): tělesa dílů z jádra – stejná jako ve 3D pohledu a IFC.
import {
  isBearing,
  STAIR_SAMPLE_WIDTH,
  stairPartSolids,
  stairSample,
  type PartSolids,
  type StairSample,
} from '@bim-light/core';
import { renderSolids, toward, type View } from '../field-picture/render-solids.ts';
import { box, solidOf, withoutSeams, type Solid } from '../field-picture/solids.ts';
import type { StageSize, Turn } from '../type-editor/shell/types.ts';
import { pieceKey, type StairPicture } from './keys.ts';
import { spiralRadius, spiralSample } from './spiral.ts';

const RISERS = 10;
/** Čelo stojí na konci stupnice – při stejné hloubce je vidět ono. */
const RISER_BIAS = 10;
/** Bližší boční schodnice zakrývá konce stupňů, vzdálenější je za nimi. */
const SIDE_BIAS = 60;

function solids(list: readonly PartSolids[], view: View): Solid[] {
  const eye = toward(view)[1];
  // Obklad a stupně na nosném dílu jsou světlejší než konstrukce.
  const bearing = list.some((p) => isBearing(p.part) && p.solids.length);
  return list.flatMap((p) => {
    const tone = bearing && !isBearing(p.part) ? 'b' : 'a';
    const all = p.solids.map((s) => {
      const y = s.faces[0]?.[0]?.y ?? 0;
      const side = p.part.kind === 'stringer' && p.part.position === 'side';
      return solidOf(s.faces, tone, {
        k: pieceKey(p.part, p.index),
        bias: side ? Math.sign(y * eye) * SIDE_BIAS : p.part.kind === 'riser' ? RISER_BIAS : 0,
      });
    });
    return withoutSeams(all);
  });
}

function ground(s: StairSample): Solid {
  if (s.spiral) {
    const c = s.g.layout.runs[0]?.arc?.center ?? { x: 0, y: 0 };
    const r = spiralRadius(s) + 250;
    return box([c.x - r, c.x + r], [c.y - r, c.y + r], [-120, -119], 'c', { bias: -9000 });
  }
  const half = STAIR_SAMPLE_WIDTH / 2;
  return box([-900, 500], [-half - 300, half + 400], [-120, -119], 'c', { bias: -9000 });
}

export function solidPicture(p: StairPicture, { w, h }: StageSize, turn: Turn = { az: 0, el: 0 }): string {
  const sample = spiralSample(p) ?? stairSample(p.m, p.t, RISERS, p.floors);
  // Rameno jde po ose x; pohled zepředu zprava jako v maketě.
  const view = { az: (sample.spiral ? -60 : -128) + turn.az, el: Math.max(-10, Math.min(85, 24 + turn.el)) };
  return renderSolids([ground(sample), ...solids(stairPartSolids(sample), view)], {
    ...{ ...view, w, h, step: 100, pad: [50, 40, 24, 40] },
    label: 'Schodiště ve 3D',
  });
}
