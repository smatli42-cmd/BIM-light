import { describe, expect, it } from 'vitest';
import {
  capRatio,
  DRAWING_FONT_FAMILY,
  drawingFont,
  FALLBACK_CAP_RATIO,
  fitCapHeight,
} from './drawing-font.ts';

describe('pokyn uživatele 2026-11-30 / kótovací písmo ISOCPEUR', () => {
  it('písmo výkresu začíná ISOCPEUR, pak přiložený osifont a volné náhrady', () => {
    const fams = DRAWING_FONT_FAMILY.split(',').map((f) => f.trim());
    expect(fams.slice(0, 2)).toEqual(['ISOCPEUR', 'osifont']);
    expect(fams).toContain('sans-serif');
  });
  it('řetězec pro canvas: velikost v px a tučné', () => {
    expect(drawingFont(12)).toBe(`12.0px ${DRAWING_FONT_FAMILY}`);
    expect(drawingFont(9.25, true)).toBe(`bold 9.3px ${DRAWING_FONT_FAMILY}`);
  });
});

describe('pokyn uživatele 2026-11-30 / číslo blíž ke kótě: výška textu = výška číslic (ISO 3098)', () => {
  it('velikost písma se zvětší tak, aby číslice měly zadanou výšku; účaří půl výšky pod středem', () => {
    expect(fitCapHeight(25, 0.7)).toEqual({ fontPx: 25 / 0.7, baseline: 12.5 });
  });
  it('poměr se změří na číslici „0“; nesmyslné měření = výchozí poměr', () => {
    const ctx = (a?: number) => ({ font: '', measureText: () => ({ actualBoundingBoxAscent: a }) });
    expect(capRatio(ctx(70))).toBeCloseTo(0.7);
    expect(capRatio(ctx(undefined), true)).toBe(FALLBACK_CAP_RATIO);
  });
});
