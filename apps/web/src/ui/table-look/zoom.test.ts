// Velikost tabulky v okně Vzhled výkazu (docs/STAV-styly-tabulek.md 16, připomínka uživatele 2027-01-02: „tabulka je
// hrozně velká a není celá vidět“). Vymyšlená data.
import { describe, expect, it } from 'vitest';
import { PX_PER_PAPER_MM } from '../../render/line-width.ts';
import { fitPlace, GAP, maxScale, READABLE, textPx, zoomTo } from './zoom.ts';

const T = 'STAV-styly-tabulek 16';
const room = { w: 1000, h: 500 };
/** Písmo řádků 2,5 mm. */
const TEXT = 2.5;
const shown = (box: { w: number; h: number }, text = TEXT) => {
  const p = fitPlace(box, room, text);
  return { ...p, w: box.w * p.k, h: box.h * p.k };
};

describe(`${T}: velikost tabulky`, () => {
  it(`${T}: malá tabulka je ve skutečné velikosti papíru a uprostřed, nezvětšuje se`, () => {
    const p = shown({ w: 100, h: 60 });
    expect(p.k).toBeCloseTo(PX_PER_PAPER_MM);
    expect(Math.abs(p.left - (room.w - p.w) / 2)).toBeLessThanOrEqual(1);
  });

  it(`${T}: široká i vysoká tabulka se vejde celá`, () => {
    for (const box of [
      { w: 400, h: 60 },
      { w: 150, h: 180 },
    ]) {
      const p = shown(box);
      expect(p.left + p.w + GAP).toBeLessThanOrEqual(room.w + 0.01);
      expect(p.top + p.h + GAP).toBeLessThanOrEqual(room.h + 0.01);
    }
  });

  it(`${T}: dlouhý výkaz, kde by písmo nešlo přečíst, se vejde na šířku a řádky se posouvají`, () => {
    const long = shown({ w: 300, h: 900 });
    expect(long.w).toBeCloseTo(room.w - 2 * GAP);
    expect(long.h).toBeGreaterThan(room.h);
    expect(textPx(long.k, TEXT)).toBeGreaterThanOrEqual(READABLE);
    // Úzký dlouhý výkaz se na šířku neroztáhne nad skutečnou velikost.
    expect(shown({ w: 80, h: 900 }).k).toBeCloseTo(PX_PER_PAPER_MM);
    // Dokud je písmo čitelné, zůstává vidět celý.
    expect(shown({ w: 150, h: 200 }).h).toBeLessThan(room.h);
  });

  it(`${T}: přiblížení drží místo pod kurzorem, i u kraje a opakovaně`, () => {
    const box = { w: 100, h: 60 };
    for (const at of [
      { x: 500, y: 100 },
      { x: 330, y: 20 },
    ]) {
      const from = fitPlace(box, room, TEXT);
      const mm = { x: (at.x - from.left) / from.k, y: (at.y - from.top) / from.k };
      const near = zoomTo(from, { x: 0, y: 0 }, at, from.k * 2, room);
      expect(near.left + mm.x * near.k - near.scroll.x).toBeCloseTo(at.x);
      expect(near.top + mm.y * near.k - near.scroll.y).toBeCloseTo(at.y);
      const back = zoomTo(near, near.scroll, at, from.k, room);
      expect(back.left - back.scroll.x).toBeCloseTo(from.left);
      expect(back.top - back.scroll.y).toBeCloseTo(from.top);
    }
  });

  it(`${T}: přiblížit jde nejvýš na 400 %, dlouhý výkaz méně, aspoň do skutečné velikosti`, () => {
    expect(maxScale({ w: 100, h: 60 })).toBeCloseTo(4 * PX_PER_PAPER_MM);
    expect(maxScale({ w: 200, h: 1500 })).toBeLessThan(3 * PX_PER_PAPER_MM);
    expect(maxScale({ w: 400, h: 20000 })).toBeCloseTo(PX_PER_PAPER_MM);
  });
});
