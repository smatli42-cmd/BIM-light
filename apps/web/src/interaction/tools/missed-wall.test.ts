// Klik mimo stěnu s oknem, dveřmi a otvorem (návrhy po kontrolách 30. 12., docs/akceptace-po-kontrolach-2026-12-30.md).
import { describe, expect, it } from 'vitest';
import { toolBench } from '../../testing/tool-bench.ts';

const A6 = 'návrhy 12-30 / A6';

describe(A6, () => {
  for (const [tool, text] of [
    ['window', 'Klikni na stěnu, okno patří do stěny.'],
    ['door', 'Klikni na stěnu, dveře patří do stěny.'],
    ['opening', 'Klikni na stěnu, otvor patří do stěny.'],
  ] as const)
    it(`${A6}: ${tool} – tři kliky mimo stěnu ukážou jednu hlášku, model se nezmění`, () => {
      const { s, click } = toolBench();
      s.setTool(tool);
      const before = s.model;
      for (const x of [1000, 2000, 3000]) click(x, 1000);
      expect(s.toasts.map((t) => t.text)).toEqual([text]);
      expect(s.model).toBe(before);
    });

  it(`${A6}: klik 5 px vedle líce stěny okno vloží`, () => {
    const b = toolBench();
    b.wall({ x: 0, y: 0 }, { x: 6000, y: 0 });
    b.s.setTool('window');
    b.click(3000, -b.s.viewport.px(5));
    expect(Object.keys(b.s.model.openings)).toHaveLength(1);
    expect(b.s.toasts).toEqual([]);
  });
});
