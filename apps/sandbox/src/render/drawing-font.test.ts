import { describe, expect, it } from 'vitest';
import { DRAWING_FONT_FAMILY, drawingFont } from './drawing-font.ts';

describe('pokyn uživatele 2026-11-30 / kótovací písmo ISOCPEUR', () => {
  it('písmo výkresu začíná ISOCPEUR, pak volné náhrady', () => {
    expect(DRAWING_FONT_FAMILY.split(',')[0]?.trim()).toBe('ISOCPEUR');
    expect(DRAWING_FONT_FAMILY).toContain('sans-serif');
  });
  it('řetězec pro canvas: velikost v px a tučné', () => {
    expect(drawingFont(12)).toBe(`12.0px ${DRAWING_FONT_FAMILY}`);
    expect(drawingFont(9.25, true)).toBe(`bold 9.3px ${DRAWING_FONT_FAMILY}`);
  });
});
