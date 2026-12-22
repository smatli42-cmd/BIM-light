import { describe, expect, it } from 'vitest';
import { placeAway, placeNear, shiftInside } from './keep-inside.ts';

describe('koncepce-rozhrani / 2 I: plovoucí prvek u kurzoru zůstane v okně', () => {
  it('vpravo dole od kurzoru; u pravého a dolního okraje se překlopí', () => {
    const size = { x: 200, y: 100 };
    const room = { x: 800, y: 600 };
    expect(placeNear({ x: 100, y: 100 }, { x: 18, y: 18 }, size, room)).toEqual({ x: 118, y: 118 });
    expect(placeNear({ x: 700, y: 550 }, { x: 18, y: 18 }, size, room)).toEqual({ x: 482, y: 432 });
  });
});

describe('navrh-revize-rozhrani R5: karta prvku se odsune mimo vybraný prvek a uzly', () => {
  const size = { x: 200, y: 100 };
  const room = { x: 800, y: 600 };
  const off = { x: 18, y: 18 };
  it('bez výběru jako dřív (vpravo dole od kurzoru)', () => {
    expect(placeAway({ x: 100, y: 100 }, off, size, room, null)).toEqual({ x: 118, y: 118 });
  });
  it('vpravo dole by zakryla výběr → jiný roh u kurzoru, jinak vedle výběru', () => {
    const avoid = { x0: 110, y0: 110, x1: 400, y1: 300 };
    const p = placeAway({ x: 300, y: 250 }, off, size, room, avoid);
    expect(placeAway({ x: 120, y: 120 }, off, size, room, avoid)).toEqual({ x: 138, y: 2 });
    expect(p).toEqual({ x: 400, y: 268 });
  });
  it('kurzor uprostřed velkého výběru → karta vedle výběru, celá v okně', () => {
    const avoid = { x0: 100, y0: 100, x1: 500, y1: 400 };
    const p = placeAway({ x: 300, y: 250 }, off, size, room, avoid);
    expect(p).toEqual({ x: 500, y: 268 });
  });
  it('výběr přes celé okno → nic se nevejde, zůstane u kurzoru', () => {
    const avoid = { x0: 0, y0: 0, x1: 800, y1: 600 };
    expect(placeAway({ x: 100, y: 100 }, off, size, room, avoid)).toEqual({ x: 118, y: 118 });
  });
});

describe('navrh-revize-rozhrani R3: nabídka palety zůstane celá v okně', () => {
  it('vejde se → stojí; nahoře nebo dole přesahuje → posune se; vyšší než okno začíná nahoře', () => {
    expect(shiftInside(100, 500, 768)).toBe(0);
    expect(shiftInside(-99, 606, 768)).toBe(107);
    expect(shiftInside(500, 800, 768)).toBe(-40);
    expect(shiftInside(-50, 900, 768)).toBe(58);
  });
});
