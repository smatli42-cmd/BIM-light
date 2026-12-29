// Doplněno podle schválných chyb (revize 29. 12. 2026): přepočet světlostí přihrádek, když zadané míry nevyjdou.
import { describe, expect, it } from 'vitest';
import type { AnyPanel, GridRect, GridSplit } from '../panel-grid/types.ts';
import { toAxis } from './grid-axis.ts';

/** Světlosti sloupců v šířce 1018 mm s jednou příčkou 18 mm (volných 1 000 mm). */
function clear(sizes: readonly (number | null)[]): number[] {
  const panel = { kind: 'panel' } as unknown as AnyPanel;
  const node = { kind: 'split', dir: 'cols', sizes, children: sizes.map(() => panel) };
  const rect: GridRect = { x0: 0, x1: 1018, z0: 0, z1: 500 };
  const out = toAxis(
    node as unknown as GridSplit<AnyPanel>,
    (r) => r.x1 - r.x0,
    rect,
    18,
  ) as GridSplit<AnyPanel>;
  // Osová velikost krajního dílu = světlost + půl příčky.
  return out.sizes.map((v) => (v ?? 0) - 9);
}

describe('STAV-nabytek A2: světlosti přihrádek', () => {
  it.each([
    ['menší zadané míry se roztáhnou v poměru', [200, 300], [400, 600]],
    ['větší zadané míry se zmenší v poměru', [800, 1200], [400, 600]],
    ['pevná míra platí a zbytek doplní volný díl', [300, null], [300, 700]],
    ['pevná míra přes celou šířku nechá volnému dílu nulu', [1500, null], [1000, 0]],
  ])('STAV-nabytek A2: %s', (_name, sizes, want) => {
    clear(sizes).forEach((v, i) => expect(v).toBeCloseTo(want[i] ?? NaN, 6));
  });
});
