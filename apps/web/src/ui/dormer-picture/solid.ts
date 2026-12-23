// Vikýř ve 3D na kusu hlavní střechy (docs/maketa-editor-typu-ostatni.md 2.7): hranoly z geometrie vikýře v jádru.
import { dormerSample, dormerTypeSolids, type DormerPiece, type DormerSample } from '@bim-light/core';
import { renderSolids, toward } from '../field-picture/render-solids.ts';
import { dot, solidOf, type P3, type Tone } from '../field-picture/solids.ts';
import type { StageSize, Turn } from '../type-editor/shell/types.ts';
import type { DormerPicture } from './keys.ts';

const LOOK: Readonly<Record<DormerPiece, readonly [tone: Tone, k: string]>> = {
  ...{ main: ['c', ''], front: ['b', 'front'], glass: ['c', 'front'] },
  ...{ side: ['b', 'side'], roof: ['a', 'roof'] },
};

/** Díly odděluje vždy rovina (střecha, líc čela, osa vikýře): který je vpředu, řekne směr pohledu. */
function depthOf({ g }: DormerSample, eye: P3) {
  const over = (tan: number) => Math.sign(dot([0, -tan, 1], eye)) || 1;
  const [roof, main] = [over(g.tanDormer), over(g.tanMain)];
  const front = eye[1] < 0 ? 1 : -1;
  const middle = (g.s0 + g.s1) / 2;
  return (piece: DormerPiece, s: number): number => {
    if (piece === 'main') return -40000 * main;
    if (piece === 'roof') return 20000 * roof;
    if (piece === 'side') return 4000 * Math.sign((s - middle) * eye[0]);
    return front * (piece === 'glass' ? 10000 : 9000);
  };
}

export function solidPicture(p: DormerPicture, { w, h }: StageSize, turn: Turn = { az: 0, el: 0 }): string {
  const sample = dormerSample(p.m, p.t);
  const view = { az: -58 + turn.az, el: Math.max(-10, Math.min(85, 22 + turn.el)) };
  const depth = depthOf(sample, toward(view));
  const solids = dormerTypeSolids(sample).map((x) => {
    const [tone, k] = LOOK[x.piece];
    return solidOf(x.faces, tone, { bias: depth(x.piece, x.faces[0]?.[0]?.x ?? 0), ...(k && { k }) });
  });
  return renderSolids(solids, {
    ...{ ...view, w, h, step: 300, pad: [46, 24, 24, 24] },
    label: 'Vikýř ve 3D',
  });
}
