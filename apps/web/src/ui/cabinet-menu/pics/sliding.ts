// Obrázky kování posuvných dveří: svislý řez horním a dolním krajem dveří z výpočtu jádra (slidingSection), takže
// dlaždice ukazuje skutečné kolejnice toho kterého kování. Šedé = korpus, modré = křídla a kolejnice.
import { slidingSection, type CorpusParams, type SectionRect, type SlidingSystem } from '@bim-light/core';
import { L, R } from './base.ts';

export const SLIDING_PICS: readonly (readonly [string, SlidingSystem])[] = [
  ['posMezi', 'board'],
  ['posRam', 'frame'],
  ['posPred', 'front'],
  ['posMala', 'small'],
  ['posMalaPred', 'smallFront'],
];

/** Ukázková skříň do dlaždice; výška se v obrázku přeruší. */
const CASE = {
  ...{ width: 1600, height: 1000, depth: 400, plinth: 70, plinthStyle: 'recessed', shelves: 0, doors: 0 },
} as unknown as CorpusParams;

/** Měřítko a výšky obou výřezů v bodech dlaždice 76 × 60. */
const VIEW: Record<SlidingSystem, { k: number; low: number }> = {
  board: { k: 0.55, low: 60 },
  frame: { k: 0.55, low: 60 },
  front: { k: 0.52, low: 22 },
  small: { k: 0.9, low: 66 },
  smallFront: { k: 0.72, low: 42 },
};
const HALF = 28;

export function slidingPic(system: SlidingSystem): string {
  const { k, low } = VIEW[system];
  const fill = system === 'frame' ? 'mirror' : 'board';
  const s = slidingSection(
    CASE,
    { carcass: 18, door: 18 },
    { leaves: 2, tracks: 2, overlap: 30, system, fill },
  );
  const high = Math.max(CASE.height, ...s.leaves.map((r) => r.z1)) + 3;
  const span = HALF / k;
  const x0 = 6;
  const view = (z0: number, top: number) => {
    const z1 = z0 + span;
    const box = (r: SectionRect, c: string) => {
      const [a, b] = [Math.max(r.z0, z0), Math.min(r.z1, z1)];
      const right = Math.min(x0 + r.y1 * k, 75);
      return b > a ? R(x0 + r.y0 * k, top + (z1 - b) * k, right - x0 - r.y0 * k, (b - a) * k, c) : '';
    };
    const side = x0 + s.body * k;
    const edge = [Math.max(0, z0), Math.min(CASE.height, z1)].map((z) => top + (z1 - z) * k) as [
      number,
      number,
    ];
    return (
      R(side, edge[1], 75 - side, edge[0] - edge[1], 'w4') +
      s.boards.map((r) => box(r, 'cut')).join('') +
      s.leaves.map((r) => box(r, 'nf')).join('') +
      s.fills.map((r) => box(r, 'w0')).join('') +
      [...s.rails.top, ...s.rails.bottom]
        .flat()
        .map((r) => box(r, 'hf'))
        .join('')
    );
  };
  return view(high - span, 1) + view(low, 31) + L(2, 30, 75, 30, 'hd');
}
