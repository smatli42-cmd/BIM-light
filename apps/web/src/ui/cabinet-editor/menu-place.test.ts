// Připomínka uživatele k náhledu A1 2026-12-15 / 6: nabídka u čísla kóty se vejde do okna editoru.
import { describe, expect, it } from 'vitest';
import { insideWindow } from './menu-place.ts';

const P = 'připomínka uživatele A1 2026-12-15 / 6';

/** Nabídka 220 × 120 px v plátně, které začíná na (100, 50) okna 0–800 × 0–600. */
function menu() {
  const rect = (left: number, top: number, right: number, bottom: number) => () => ({
    left,
    top,
    right,
    bottom,
  });
  const par = { getBoundingClientRect: rect(100, 50, 700, 550) };
  const win = { getBoundingClientRect: rect(0, 0, 800, 600) };
  return {
    offsetParent: par,
    offsetWidth: 220,
    offsetHeight: 120,
    closest: () => win,
  } as unknown as HTMLElement;
}

describe(P, () => {
  it(`${P}: u pravého okraje okna se nabídka posune doleva, u spodního se otevře nad číslem`, () => {
    const at = insideWindow(menu(), { x: 650, y: 500 });
    expect(100 + at.x + 220).toBeLessThanOrEqual(800 - 4);
    expect(50 + at.y + 120).toBeLessThanOrEqual(600 - 4);
    expect(50 + at.y + 120).toBeLessThanOrEqual(50 + 500);
  });

  it(`${P}: uprostřed zůstane pod číslem`, () => {
    expect(insideWindow(menu(), { x: 200, y: 100 })).toEqual({ x: 180, y: 112 });
  });
});
