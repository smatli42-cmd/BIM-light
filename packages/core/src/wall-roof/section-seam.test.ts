// Šev mezi hranoly jedné stěny se v pohledu ani v řezu nekreslí.
import { describe, expect, it } from 'vitest';
import { sectionFrame } from '../section/frame.ts';
import type { Prism } from './prisms.ts';
import { prismCut, prismSilhouette } from './section.ts';

/** Část stěny podél osy y; vršek ve výšce `z`. */
const part = (y0: number, y1: number, z: number): Prism => ({
  polygon: [
    { x: 0, y: y0 },
    { x: 100, y: y0 },
    { x: 100, y: y1 },
    { x: 0, y: y1 },
  ],
  top: { a: 0, b: 0, c: z },
  bottom: 0,
});

describe('zkouška podkroví 31. 12. / 6: příčka pod zlomem stropu a šikminy nemá v pohledu svislou čáru', () => {
  it('části stěny, které se dotýkají s chybou zaokrouhlení, jsou jedna plocha', () => {
    const at = 3126.014355827743;
    const parts = [part(1165, at, 2874), part(at + 2e-12, 6900, 2600)];
    const frame = (x: number) =>
      sectionFrame({
        points: [
          { x, y: 0 },
          { x, y: 8000 },
        ],
        direction: 'left',
        depth: null,
      });
    expect(prismSilhouette(parts, frame(2000))).toHaveLength(1);
    expect(prismCut(parts, frame(50))).toHaveLength(1);
  });
});
