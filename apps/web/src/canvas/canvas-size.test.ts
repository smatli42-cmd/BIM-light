// Ostrost kresby při zvětšení Windows a prohlížeče (zkouška na cizím počítači 2026-12-30).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitCanvas } from './canvas-size.ts';

const T = 'revize 2026-12-30 / jiný počítač: ostrost';

function fit(ratio: number, left: number, top: number, width: number, height: number) {
  vi.stubGlobal('window', { devicePixelRatio: ratio });
  const rect = { left, top, right: left + width, bottom: top + height, width, height };
  const canvas = { width: 0, height: 0, getBoundingClientRect: () => rect } as unknown as HTMLCanvasElement;
  const v = { resize: vi.fn() };
  fitCanvas(canvas, v);
  expect(v.resize).toHaveBeenCalledWith(width, height);
  return [canvas.width, canvas.height];
}

describe(T, () => {
  afterEach(() => vi.unstubAllGlobals());

  it(`${T}: plátno má přesně tolik pixelů, kolik jich zabere na displeji mezi zaokrouhlenými hranami`, () => {
    // Horní hrana 142,58 (143), dolní 603,41 (603): 460 pixelů, ne 461 podle výšky 460,83.
    expect(fit(1, 381.61, 142.58, 918.39, 460.83)).toEqual([918, 460]);
    expect(fit(1.25, 100, 50, 400, 300)).toEqual([500, 375]);
    expect(fit(1.5, 10.3, 0, 100, 100)).toEqual([150, 150]);
  });
});
