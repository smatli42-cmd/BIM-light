import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';

describe('připomínky výkres obkladu 2026-12-07 / A: display.setPaperSizes', () => {
  it('A: změní jen zadané velikosti, ostatní zůstanou; prázdná změna a záporné číslo se odmítnou', () => {
    const f = fixture();
    const before = f.model.display.paperSizes;
    f.run('display.setPaperSizes', { paperSizes: { legendSwatch: 10 } });
    expect(f.model.display.paperSizes).toEqual({ ...before, legendSwatch: 10 });
    expect(f.editor.execute('display.setPaperSizes', { paperSizes: {} }).ok).toBe(false);
    expect(f.editor.execute('display.setPaperSizes', { paperSizes: { roomText: -1 } }).ok).toBe(false);
    expect(f.editor.execute('display.setPaperSizes', { paperSizes: { neznamy: 1 } }).ok).toBe(false);
    expect(f.model.display.paperSizes.legendSwatch).toBe(10);
  });
});
