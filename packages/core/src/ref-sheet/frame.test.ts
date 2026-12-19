// Rámec pohledu (navrh-pdf-podklad 4.4): bod papíru → skutečnost a zpět (překryv pdf_overlay, fronta-nalezu-2 PK2-1).
import { describe, expect, it } from 'vitest';
import { framePaper, framePoint, type RefFrame } from './frame.ts';

describe('navrh-pdf-podklad 4.4: rámec pohledu', () => {
  it('fronta-nalezu-2 PK2-1: framePaper vrátí skutečný bod zpět na papír (měřítko, počátek, natočení, at)', () => {
    const f: RefFrame = { scale: 25, origin: { x: 40, y: 30 }, rotation: 90, at: { x: 5000, y: 3000 } };
    const p = { x: 52, y: 61 };
    const back = framePaper(f, framePoint(f, p));
    expect(back.x).toBeCloseTo(p.x, 9);
    expect(back.y).toBeCloseTo(p.y, 9);
    expect(framePaper({ scale: 10 }, { x: 100, y: -50 })).toEqual({ x: 10, y: -5 });
  });
});
