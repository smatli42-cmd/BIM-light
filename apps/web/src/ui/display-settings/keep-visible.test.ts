import { describe, expect, it } from 'vitest';
import { scrollDelta } from './keep-visible.ts';

describe('připomínka 2026-12-17 / Nastavení zobrazení: vybraná buňka zůstane vidět', () => {
  it('buňka uvnitř se neposouvá', () => expect(scrollDelta(200, 300, 150, 800)).toBe(0));
  it('buňka pod ukotveným sloupcem posune zpět', () => expect(scrollDelta(100, 200, 150, 800)).toBe(-50));
  it('buňka za pravým okrajem posune dopředu', () => expect(scrollDelta(750, 900, 150, 800)).toBe(100));
  it('širší než okno: levý okraj zůstane za ukotveným sloupcem', () =>
    expect(scrollDelta(300, 1200, 150, 800)).toBe(150));
});
