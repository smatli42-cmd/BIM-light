import { describe, expect, it } from 'vitest';
import { boxBefore, orderBoxes, type Box3 } from './box-order.ts';

const M = 'maketa-editor-typu / 3 (3D náhled)';
const box = (x: number[], y: number[], z: number[]): Box3 => ({
  min: [x[0] ?? 0, y[0] ?? 0, z[0] ?? 0],
  max: [x[1] ?? 0, y[1] ?? 0, z[1] ?? 0],
});

describe(M, () => {
  const wall = box([0, 100], [0, 1000], [0, 300]);
  const nose = box([90, 110], [0, 20], [300, 350]);
  const view = [0.5, 0.3, 0.8] as const;

  it(`${M}: kvádr za dělicí rovinou se kreslí dřív, i když má střed blíž`, () => {
    expect(boxBefore(wall, nose, view)).toBe(-1);
    expect(boxBefore(nose, wall, view)).toBe(1);
    expect(orderBoxes([nose, wall], view)).toEqual([1, 0]);
  });

  it(`${M}: každý kvádr je v pořadí právě jednou a po všem, co leží za ním`, () => {
    const boxes = [0, 1, 2].flatMap((x) =>
      [0, 1, 2].map((z) => box([x * 100, x * 100 + 90], [0, 50 + 40 * x], [z * 100, z * 100 + 90])),
    );
    const order = orderBoxes(boxes, view);
    expect([...order].sort((a, b) => a - b)).toEqual(boxes.map((_, i) => i));
    for (const [n, i] of order.entries())
      for (const j of order.slice(n + 1))
        expect(boxBefore(boxes[i] as Box3, boxes[j] as Box3, view)).not.toBe(1);
  });
});
